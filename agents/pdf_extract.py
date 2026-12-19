"""
Digital-first hybrid PDF extractor for JobsGhar.

Tier 1: `pdfplumber` (MIT) extracts layout-preserved text, structured Markdown tables,
        and embedded PDF `Link` annotations (`page.hyperlinks`) without rasterizing.
Tier 2: Per-page fallback to Tesseract OCR (`agents/ocr_notice.py`, `-l nep+eng`) ONLY
        for pages that are image-only, empty, or `(cid:...)`-garbled.
"""

from __future__ import annotations

import html as html_mod
import logging
import re
import shutil
import tempfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Literal, Optional

from link_extractor import LinkHarvestResult, extract_links_from_html
from ocr_notice import (
    AGENTS_TMP_DIR,
    DEFAULT_DPI,
    DEFAULT_MAX_PAGES,
    DEFAULT_TIMEOUT_SEC,
    LOW_CONFIDENCE_THRESHOLD,
    ensure_tmp_dir,
    is_tesseract_available,
    ocr_image,
)
from preeti_convert import convert_preeti_if_needed

logger = logging.getLogger(__name__)

PdfExtractionMethod = Literal["pdfplumber", "tesseract", "hybrid", "none"]

_CID_RE = re.compile(r"\(cid:\d+\)")
_VALID_CHAR_RE = re.compile(r"[A-Za-z0-9\u0900-\u097F]")


@dataclass
class HybridPdfResult:
    text: str = ""
    extraction_method: PdfExtractionMethod = "none"
    pages_processed: int = 0
    digital_pages: int = 0
    ocr_pages: int = 0
    tables_count: int = 0
    hyperlinks: list[dict[str, Any]] = field(default_factory=list)
    harvest: Optional[LinkHarvestResult] = None
    ocr_confidence: Optional[float] = None
    low_confidence: bool = False
    preeti_converted: bool = False
    error: Optional[str] = None


def _is_digital_page_text_usable(text: str, *, has_table: bool = False) -> bool:
    """Return True if pdfplumber extracted clean machine-readable text (not image-only or cid-garbled)."""
    raw = (text or "").strip()
    if not raw and not has_table:
        return False
    cid_matches = _CID_RE.findall(raw)
    if len(cid_matches) >= 3 or (cid_matches and len(cid_matches) * 12 > len(raw)):
        return False
    cleaned = _CID_RE.sub("", raw)
    valid_chars = len(_VALID_CHAR_RE.findall(cleaned))
    if has_table and valid_chars >= 12:
        return True
    return valid_chars >= 30


def _table_to_markdown(rows: list[list[Any]]) -> str:
    """Convert a pdfplumber table matrix into a clean Markdown pipe table."""
    cleaned_rows: list[list[str]] = []
    for row in rows or []:
        if not row:
            continue
        cells = [" ".join(str(c or "").split()).replace("|", "/") for c in row]
        if any(cells):
            cleaned_rows.append(cells)
    if len(cleaned_rows) < 1:
        return ""
    col_count = max(len(r) for r in cleaned_rows)
    if col_count == 0:
        return ""
    padded = [r + [""] * (col_count - len(r)) for r in cleaned_rows]
    header = "| " + " | ".join(padded[0]) + " |"
    sep = "| " + " | ".join(["---"] * col_count) + " |"
    body = ["| " + " | ".join(r) + " |" for r in padded[1:]]
    return "\n".join([header, sep, *body])


def _ocr_single_page(
    pdf_path: Path,
    page_num: int,
    *,
    dpi: int,
    timeout_sec: int,
    work_dir: Path,
) -> tuple[str, float]:
    """Rasterize and OCR a single 1-indexed PDF page via pdf2image + Tesseract."""
    if not is_tesseract_available():
        return "", 0.0
    from pdf2image import convert_from_path

    images = convert_from_path(
        str(pdf_path),
        dpi=dpi,
        first_page=page_num,
        last_page=page_num,
        output_folder=str(work_dir),
        timeout=timeout_sec,
    )
    if not images:
        return "", 0.0
    img = images[0]
    try:
        return ocr_image(img, timeout_sec=timeout_sec)
    finally:
        try:
            img.close()
        except Exception:
            pass


def _extract_page_hyperlinks(page: Any, page_num: int) -> list[dict[str, Any]]:
    """Extract valid http/https/mailto URIs from PDF Link annotations on a page."""
    out: list[dict[str, Any]] = []
    seen: set[str] = set()
    for link in getattr(page, "hyperlinks", None) or []:
        uri = str(link.get("uri") or "").strip()
        if not uri or not uri.lower().startswith(("http://", "https://", "mailto:")):
            continue
        if uri in seen:
            continue
        seen.add(uri)
        label = ""
        try:
            bbox = (link.get("x0"), link.get("top"), link.get("x1"), link.get("bottom"))
            if all(v is not None for v in bbox):
                cropped = page.within_bbox(bbox).extract_text() or ""
                label = " ".join(cropped.split())[:120]
        except Exception:
            label = ""
        out.append({"uri": uri, "label": label or "Link", "page": page_num})
    return out


def extract_pdf_hybrid(
    pdf_path: str | Path,
    *,
    page_url: str = "",
    dpi: int = DEFAULT_DPI,
    max_pages: int = DEFAULT_MAX_PAGES,
    timeout_sec: int = DEFAULT_TIMEOUT_SEC,
    low_conf_threshold: float = LOW_CONFIDENCE_THRESHOLD,
) -> HybridPdfResult:
    """
    Extract text, Markdown tables, and embedded hyperlinks from a PDF using
    `pdfplumber` first, falling back per page to Tesseract OCR only when needed.
    """
    path = Path(pdf_path)
    if not path.is_file():
        return HybridPdfResult(
            extraction_method="none",
            low_confidence=True,
            error=f"PDF not found: {path}",
        )

    try:
        import pdfplumber
    except Exception as exc:
        return HybridPdfResult(
            extraction_method="none",
            low_confidence=True,
            error=f"pdfplumber unavailable: {exc}",
        )

    ensure_tmp_dir()
    work_dir = Path(tempfile.mkdtemp(prefix="pdf_hybrid_", dir=str(AGENTS_TMP_DIR)))
    page_chunks: list[str] = []
    all_hyperlinks: list[dict[str, Any]] = []
    ocr_confs: list[float] = []
    digital_pages = 0
    ocr_pages = 0
    tables_count = 0
    preeti_used = False

    try:
        with pdfplumber.open(str(path)) as pdf:
            pages = list(pdf.pages[:max_pages])
            if not pages:
                return HybridPdfResult(
                    extraction_method="none",
                    low_confidence=True,
                    error="PDF yielded 0 pages",
                )

            for idx, page in enumerate(pages, start=1):
                try:
                    raw_page_text = page.extract_text(layout=True) or ""
                    conv_text, used_p = convert_preeti_if_needed(raw_page_text)
                    preeti_used = preeti_used or used_p

                    md_tables: list[str] = []
                    try:
                        for tbl in page.find_tables() or []:
                            rows = tbl.extract()
                            md_tbl = _table_to_markdown(rows)
                            if md_tbl:
                                conv_tbl, tbl_p = convert_preeti_if_needed(md_tbl)
                                preeti_used = preeti_used or tbl_p
                                md_tables.append(conv_tbl)
                    except Exception:
                        pass

                    page_links = _extract_page_hyperlinks(page, idx)
                    all_hyperlinks.extend(page_links)

                    if _is_digital_page_text_usable(conv_text, has_table=bool(md_tables)):
                        digital_pages += 1
                        tables_count += len(md_tables)
                        parts = [conv_text.strip()] if conv_text.strip() else []
                        parts.extend(md_tables)
                        if parts:
                            page_chunks.append("\n\n".join(parts))
                    else:
                        ocr_text, ocr_conf = _ocr_single_page(
                            path,
                            idx,
                            dpi=dpi,
                            timeout_sec=timeout_sec,
                            work_dir=work_dir,
                        )
                        ocr_pages += 1
                        ocr_confs.append(ocr_conf)
                        if ocr_text:
                            conv_ocr, ocr_p = convert_preeti_if_needed(ocr_text)
                            preeti_used = preeti_used or ocr_p
                            page_chunks.append(conv_ocr.strip())
                finally:
                    try:
                        page.flush_cache()
                    except Exception:
                        pass
    except Exception as exc:
        logger.warning("Hybrid PDF extraction failed gracefully for %s: %s", path.name, exc)
        return HybridPdfResult(
            extraction_method="none",
            low_confidence=True,
            error=f"{type(exc).__name__}: {exc}",
        )
    finally:
        shutil.rmtree(work_dir, ignore_errors=True)

    combined_text = "\n\n".join(c for c in page_chunks if c).strip()
    if digital_pages > 0 and ocr_pages == 0:
        method: PdfExtractionMethod = "pdfplumber"
    elif ocr_pages > 0 and digital_pages == 0:
        method = "tesseract"
    elif digital_pages > 0 and ocr_pages > 0:
        method = "hybrid"
    else:
        method = "none"

    mean_ocr_conf = round(sum(ocr_confs) / len(ocr_confs), 2) if ocr_confs else None
    is_low_conf = (not combined_text) or (
        mean_ocr_conf is not None and mean_ocr_conf < low_conf_threshold
    )

    # Synthesize anchor tags for embedded PDF hyperlinks so link_extractor classifies them consistently
    anchor_lines = [
        f'<p><a href="{html_mod.escape(h["uri"], quote=True)}">{html_mod.escape(h["label"])}</a></p>'
        for h in all_hyperlinks
    ]
    synthetic_html = f"<html><body><main>{''.join(anchor_lines)}</main></body></html>" if anchor_lines else ""
    harvest = extract_links_from_html(
        synthetic_html,
        page_url or "https://localhost/",
        ocr_text=combined_text,
    )

    return HybridPdfResult(
        text=combined_text,
        extraction_method=method,
        pages_processed=digital_pages + ocr_pages,
        digital_pages=digital_pages,
        ocr_pages=ocr_pages,
        tables_count=tables_count,
        hyperlinks=all_hyperlinks,
        harvest=harvest,
        ocr_confidence=mean_ocr_conf,
        low_confidence=is_low_conf,
        preeti_converted=preeti_used,
    )

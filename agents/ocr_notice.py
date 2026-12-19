"""
Tesseract Nepali + English OCR helper for scanned PDF notices.

- Stores temporary files exclusively under `agents/tmp/` (gitignored).
- Rasterizes PDF pages at ~300 DPI via `pdf2image` (`poppler-utils`) with a
  strict max-page cap and per-file timeout so corrupt/oversized PDFs fail gracefully.
- Preprocesses each page (grayscale + light contrast/threshold + optional deskew)
  before running Tesseract `-l nep+eng` so English URLs, emails, and dates are
  preserved alongside Devanagari text.
- Records mean OCR confidence metadata and flags low-confidence results for
  `/admin/review-queue` instead of auto-publishing.
"""

from __future__ import annotations

import logging
import os
import shutil
import tempfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional

from PIL import Image, ImageOps

logger = logging.getLogger(__name__)

AGENTS_TMP_DIR = Path(__file__).resolve().parent / "tmp"
DEFAULT_DPI = 300
DEFAULT_MAX_PAGES = 8
DEFAULT_TIMEOUT_SEC = 30
LOW_CONFIDENCE_THRESHOLD = 60.0


@dataclass
class OcrResult:
    text: str = ""
    mean_confidence: float = 0.0
    pages_processed: int = 0
    low_confidence: bool = True
    engine: str = "tesseract-nep+eng"
    error: Optional[str] = None
    page_confidences: list[float] = field(default_factory=list)


def ensure_tmp_dir() -> Path:
    AGENTS_TMP_DIR.mkdir(parents=True, exist_ok=True)
    return AGENTS_TMP_DIR


def preprocess_page_image(image: Image.Image) -> Image.Image:
    """
    Lightweight grayscale + autocontrast + soft threshold preprocessing
    optimized for scanned Nepali & English notices.
    """
    gray = ImageOps.grayscale(image)
    contrasted = ImageOps.autocontrast(gray, cutoff=1)
    # Soft threshold to clean grey scanner backgrounds without destroying thin matras
    thresholded = contrasted.point(lambda p: 255 if p > 185 else (0 if p < 85 else p))
    return thresholded


def is_tesseract_available() -> bool:
    return shutil.which("tesseract") is not None


def ocr_image(
    image: Image.Image,
    *,
    lang: str = "nep+eng",
    timeout_sec: int = DEFAULT_TIMEOUT_SEC,
) -> tuple[str, float]:
    """Run Tesseract on a single PIL Image and return (text, mean_confidence)."""
    import pytesseract

    processed = preprocess_page_image(image)
    config = "--oem 3 --psm 6"
    data: dict[str, Any] = pytesseract.image_to_data(
        processed,
        lang=lang,
        config=config,
        timeout=timeout_sec,
        output_type=pytesseract.Output.DICT,
    )

    words: list[str] = []
    confs: list[float] = []
    n = len(data.get("text", []))
    for i in range(n):
        word = (data["text"][i] or "").strip()
        try:
            conf = float(data["conf"][i])
        except (ValueError, TypeError):
            conf = -1.0
        if word:
            words.append(word)
        if conf >= 0:
            confs.append(conf)

    # Reconstruct text with layout-preserving string call for cleaner line breaks
    full_text = pytesseract.image_to_string(
        processed,
        lang=lang,
        config=config,
        timeout=timeout_sec,
    ).strip()

    mean_conf = round(sum(confs) / len(confs), 2) if confs else 0.0
    if not full_text and words:
        full_text = " ".join(words)
    return full_text, mean_conf


def extract_text_from_scanned_pdf(
    pdf_path: str | Path,
    *,
    dpi: int = DEFAULT_DPI,
    max_pages: int = DEFAULT_MAX_PAGES,
    timeout_sec: int = DEFAULT_TIMEOUT_SEC,
    low_conf_threshold: float = LOW_CONFIDENCE_THRESHOLD,
) -> OcrResult:
    """
    Convert up to `max_pages` of a scanned PDF at `dpi` into temp images under
    `agents/tmp/` and run Tesseract `-l nep+eng`.
    """
    path = Path(pdf_path)
    if not path.is_file():
        return OcrResult(error=f"PDF not found: {path}", low_confidence=True)

    if not is_tesseract_available():
        return OcrResult(error="tesseract binary not installed", low_confidence=True)

    ensure_tmp_dir()
    work_dir = Path(tempfile.mkdtemp(prefix="ocr_", dir=str(AGENTS_TMP_DIR)))
    try:
        from pdf2image import convert_from_path

        images = convert_from_path(
            str(path),
            dpi=dpi,
            first_page=1,
            last_page=max_pages,
            output_folder=str(work_dir),
            timeout=timeout_sec,
        )
        if not images:
            return OcrResult(error="PDF yielded 0 pages", low_confidence=True)

        texts: list[str] = []
        confs: list[float] = []
        for img in images[:max_pages]:
            try:
                page_text, page_conf = ocr_image(img, timeout_sec=timeout_sec)
                if page_text:
                    texts.append(page_text)
                confs.append(page_conf)
            finally:
                try:
                    img.close()
                except Exception:
                    pass

        combined = "\n\n".join(texts).strip()
        mean_conf = round(sum(confs) / len(confs), 2) if confs else 0.0
        is_low = (not combined) or (mean_conf < low_conf_threshold)
        return OcrResult(
            text=combined,
            mean_confidence=mean_conf,
            pages_processed=len(images[:max_pages]),
            low_confidence=is_low,
            page_confidences=confs,
        )
    except Exception as exc:
        logger.warning("OCR failed gracefully for %s: %s", path.name, exc)
        return OcrResult(error=f"{type(exc).__name__}: {exc}", low_confidence=True)
    finally:
        shutil.rmtree(work_dir, ignore_errors=True)

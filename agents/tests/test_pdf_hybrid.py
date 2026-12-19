"""Offline unit tests for digital-first hybrid PDF extraction (pdfplumber + Tesseract OCR fallback)."""

from __future__ import annotations

import sys
from pathlib import Path
from unittest.mock import patch

AGENTS_DIR = Path(__file__).resolve().parent.parent
if str(AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(AGENTS_DIR))

from newsroom_crawlee import process_notice_content  # noqa: E402
from pdf_extract import _is_digital_page_text_usable, extract_pdf_hybrid  # noqa: E402


def _build_pdf(pages: list[dict]) -> bytes:
    """
    Minimal pure-Python PDF 1.4 generator for offline unit tests.
    Each page dict supports:
      - lines: list[tuple[int, int, str]]  (x, y, text)
      - rects: list[tuple[int, int, int, int]] (x, y, w, h) for table grid lines
      - links: list[tuple[int, int, int, int, str]] (x1, y1, x2, y2, uri)
    """
    objects: list[bytes] = []

    def add_obj(body: bytes) -> int:
        objects.append(body)
        return len(objects)

    catalog_id = add_obj(b"")  # placeholder 1
    pages_id = add_obj(b"")    # placeholder 2
    font_id = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")

    page_ids: list[int] = []
    for p in pages:
        stream_parts: list[str] = []
        for x, y, txt in p.get("lines", []):
            esc = txt.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
            stream_parts.append(f"BT /F1 11 Tf {x} {y} Td ({esc}) Tj ET")
        for x, y, w, h in p.get("rects", []):
            # Draw explicit line segments so pdfplumber.find_tables() detects cell edges
            stream_parts.append(f"{x} {y} m {x + w} {y} l S")
            stream_parts.append(f"{x} {y + h} m {x + w} {y + h} l S")
            stream_parts.append(f"{x} {y} m {x} {y + h} l S")
            stream_parts.append(f"{x + w} {y} m {x + w} {y + h} l S")
        stream_bytes = "\n".join(stream_parts).encode("latin-1", errors="replace")
        content_id = add_obj(
            f"<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii") + stream_bytes + b"\nendstream"
        )

        annot_ids: list[int] = []
        for x1, y1, x2, y2, uri in p.get("links", []):
            a_id = add_obj(
                f"<< /Type /Annot /Subtype /Link /Rect [{x1} {y1} {x2} {y2}] "
                f"/Border [0 0 0] /A << /S /URI /URI ({uri}) >> >>".encode("ascii")
            )
            annot_ids.append(a_id)

        annots_entry = (
            f" /Annots [{' '.join(f'{aid} 0 R' for aid in annot_ids)}]" if annot_ids else ""
        )
        page_id = add_obj(
            f"<< /Type /Page /Parent {pages_id} 0 R /MediaBox [0 0 612 792] "
            f"/Resources << /Font << /F1 {font_id} 0 R >> >> /Contents {content_id} 0 R{annots_entry} >>".encode(
                "ascii"
            )
        )
        page_ids.append(page_id)

    objects[catalog_id - 1] = f"<< /Type /Catalog /Pages {pages_id} 0 R >>".encode("ascii")
    kids = " ".join(f"{pid} 0 R" for pid in page_ids)
    objects[pages_id - 1] = f"<< /Type /Pages /Kids [{kids}] /Count {len(page_ids)} >>".encode("ascii")

    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for idx, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out.extend(f"{idx} 0 obj\n".encode("ascii"))
        out.extend(obj)
        out.extend(b"\nendobj\n")

    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    out.extend(
        f"trailer\n<< /Size {len(objects) + 1} /Root {catalog_id} 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "ascii"
        )
    )
    return bytes(out)


def test_digital_pdf_skips_ocr_and_extracts_embedded_hyperlinks(tmp_path: Path):
    pdf_path = tmp_path / "digital_notice.pdf"
    pdf_bytes = _build_pdf(
        [
            {
                "lines": [
                    (50, 740, "Vacancy Announcement - IFB No: NGO-2083-11"),
                    (50, 715, "Apply Online via Google Form before 2027-01-20."),
                    (50, 690, "Download Detailed Job Description (Drive)"),
                ],
                "links": [
                    (50, 710, 320, 728, "https://forms.gle/testApply123"),
                    (50, 685, 320, 703, "https://drive.google.com/file/d/abc123/view"),
                ],
            }
        ]
    )
    pdf_path.write_bytes(pdf_bytes)

    with patch("pdf_extract._ocr_single_page") as mock_ocr:
        res = extract_pdf_hybrid(pdf_path, page_url="https://example.org.np/notice.pdf")

    mock_ocr.assert_not_called()
    assert res.extraction_method == "pdfplumber"
    assert res.digital_pages == 1
    assert res.ocr_pages == 0
    assert res.low_confidence is False
    assert res.harvest is not None
    assert res.harvest.apply_url == "https://forms.gle/testApply123"
    assert any(
        d.url == "https://drive.google.com/file/d/abc123/view"
        for d in res.harvest.document_links
    )

    item = process_notice_content(
        source={"id": "ngo", "name": "NGO Portal", "type": "job", "trusted": True},
        url="https://example.org.np/notice.pdf",
        title="Vacancy Announcement",
        raw_text=res.text,
        extraction_mode=res.extraction_method,
        pdf_result=res,
    )
    assert item.pdf_extraction_method == "pdfplumber"
    assert item.pdf_pages_processed == 1
    assert item.pdf_hyperlinks_count == 2
    assert item.apply_url == "https://forms.gle/testApply123"


def test_digital_pdf_extracts_structured_table_to_markdown(tmp_path: Path):
    pdf_path = tmp_path / "table_notice.pdf"
    # 2x2 grid at y=600..660, x=50..350
    pdf_bytes = _build_pdf(
        [
            {
                "lines": [
                    (60, 642, "Position"),
                    (210, 642, "Count"),
                    (60, 612, "Civil Engineer"),
                    (210, 612, "2"),
                ],
                "rects": [
                    (50, 630, 150, 30),
                    (200, 630, 150, 30),
                    (50, 600, 150, 30),
                    (200, 600, 150, 30),
                ],
            }
        ]
    )
    pdf_path.write_bytes(pdf_bytes)

    with patch("pdf_extract._ocr_single_page") as mock_ocr:
        res = extract_pdf_hybrid(pdf_path)

    mock_ocr.assert_not_called()
    assert res.extraction_method == "pdfplumber"
    assert res.tables_count >= 1
    assert "| Position | Count |" in res.text
    assert "| Civil Engineer | 2 |" in res.text


def test_image_only_pdf_falls_back_to_tesseract_and_flags_low_conf(tmp_path: Path):
    pdf_path = tmp_path / "scanned_empty.pdf"
    pdf_path.write_bytes(_build_pdf([{"lines": []}]))

    with patch("pdf_extract._ocr_single_page", return_value=("Scanned Notice Text 2083", 42.0)) as mock_ocr:
        res = extract_pdf_hybrid(pdf_path)

    mock_ocr.assert_called_once()
    assert res.extraction_method == "tesseract"
    assert res.ocr_pages == 1
    assert res.digital_pages == 0
    assert res.low_confidence is True
    assert res.ocr_confidence == 42.0

    item = process_notice_content(
        source={"id": "gov", "name": "Gov Portal", "type": "tender", "trusted": True},
        url="https://example.gov.np/scanned.pdf",
        title="Tender Notice",
        raw_text=res.text,
        extraction_mode=res.extraction_method,
        pdf_result=res,
    )
    assert item.confidence_score == "red"
    assert item.pdf_extraction_method == "tesseract"


def test_cid_garbled_text_triggers_ocr_fallback():
    cid_spam = " ".join(f"(cid:{i})" for i in range(1, 25))
    assert _is_digital_page_text_usable(cid_spam) is False


def test_mixed_two_page_pdf_reports_hybrid_mode(tmp_path: Path):
    pdf_path = tmp_path / "mixed.pdf"
    pdf_bytes = _build_pdf(
        [
            {"lines": [(50, 740, "Digital Cover Page: Invitation for Bids IFB No: 2083-01")]},
            {"lines": []},
        ]
    )
    pdf_path.write_bytes(pdf_bytes)

    with patch("pdf_extract._ocr_single_page", return_value=("Annex scanned page content", 81.5)) as mock_ocr:
        res = extract_pdf_hybrid(pdf_path)

    mock_ocr.assert_called_once()
    assert res.extraction_method == "hybrid"
    assert res.digital_pages == 1
    assert res.ocr_pages == 1
    assert res.pages_processed == 2
    assert res.low_confidence is False


def test_corrupt_pdf_fails_gracefully(tmp_path: Path):
    bad_pdf = tmp_path / "corrupt.pdf"
    bad_pdf.write_bytes(b"%PDF-1.4\nnot-a-valid-pdf-body")

    res = extract_pdf_hybrid(bad_pdf)
    assert res.extraction_method == "none"
    assert res.low_confidence is True
    assert res.error is not None


def test_preeti_text_in_digital_pdf_is_converted(tmp_path: Path):
    pdf_path = tmp_path / "preeti.pdf"
    pdf_bytes = _build_pdf(
        [
            {
                "lines": [
                    (50, 740, "g]kfn ;/sf/ :jf:Yo ;]jf ;rgf 2083/84-12 cfj]bg lbg'xf];\\"),
                    (50, 715, "g]kfn ;/sf/ :jf:Yo ;]jf ;rgf 2083/84-12 cfj]bg lbg'xf];\\"),
                ]
            }
        ]
    )
    pdf_path.write_bytes(pdf_bytes)

    with patch("pdf_extract._ocr_single_page") as mock_ocr:
        res = extract_pdf_hybrid(pdf_path)

    mock_ocr.assert_not_called()
    assert res.preeti_converted is True
    assert "नेपाल" in res.text

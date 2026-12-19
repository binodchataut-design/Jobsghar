"""Unit tests for Preeti-to-Unicode, Tesseract OCR fallback, and Crawlee deduplication."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from unittest.mock import patch

import pytest

AGENTS_DIR = Path(__file__).resolve().parent.parent
if str(AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(AGENTS_DIR))

import newsroom_crawlee as nc  # noqa: E402
import ocr_notice as ocr  # noqa: E402
import preeti_convert as pc  # noqa: E402


# ---------------------------------------------------------------------------
# Preeti converter unit tests
# ---------------------------------------------------------------------------


def test_preeti_pure_unicode_passthrough():
    text = "नेपाल सरकार लोक सेवा आयोग २०८३"
    out, changed = pc.convert_preeti_if_needed(text)
    assert out == text
    assert changed is False


def test_preeti_pure_english_passthrough():
    text = "Apply before the deadline at https://jobsghar.com/jobs or hr@example.com."
    out, changed = pc.convert_preeti_if_needed(text)
    assert out == text
    assert changed is False


def test_preeti_samples_numbers_conjuncts_halanta():
    # Standard Preeti word
    out_nepal, ch1 = pc.convert_preeti_if_needed("g]kfn")
    assert out_nepal == "नेपाल"
    assert ch1 is True

    # Conjuncts (प्रति, विधा)
    out_prati, ch2 = pc.convert_preeti_if_needed("k|lt")
    assert out_prati == "प्रति"
    assert ch2 is True

    out_vidha, _ = pc.convert_preeti_if_needed("ljwf")
    assert out_vidha == "विधा"

    # Halanta (क्)
    out_halanta, ch3 = pc.convert_preeti_if_needed("s\\")
    assert out_halanta == "क्"
    assert ch3 is True

    # Numbers with Preeti word
    out_nums, ch4 = pc.convert_preeti_if_needed("g]kfn !=@#")
    assert out_nums == "नेपाल १.२३"
    assert ch4 is True


def test_preeti_mixed_unicode_and_preeti():
    text = "नेपाल सरकार g]kfn k|lt"
    out, changed = pc.convert_preeti_if_needed(text)
    assert changed is True
    assert "नेपाल सरकार" in out
    assert "नेपाल प्रति" in out


# ---------------------------------------------------------------------------
# OCR helper fallback & confidence tests
# ---------------------------------------------------------------------------


def test_ocr_missing_pdf_fails_gracefully():
    res = ocr.extract_text_from_scanned_pdf(AGENTS_DIR / "tmp" / "nonexistent_12345.pdf")
    assert res.low_confidence is True
    assert res.error is not None
    assert "not found" in res.error


def test_ocr_missing_tesseract_binary_fails_gracefully(tmp_path: Path):
    dummy_pdf = tmp_path / "sample.pdf"
    dummy_pdf.write_bytes(b"%PDF-1.4\n%fake")
    with patch.object(ocr, "is_tesseract_available", return_value=False):
        res = ocr.extract_text_from_scanned_pdf(dummy_pdf)
    assert res.low_confidence is True
    assert res.error == "tesseract binary not installed"


def test_ocr_low_confidence_flags_item_red():
    item = nc.process_notice_content(
        source={"id": "psc", "name": "PSC", "type": "job", "trusted": True},
        url="https://psc.gov.np/notice/1",
        title="Vacancy Notice",
        raw_text="Apply before 2027-01-15.\nRequirements:\n- Bachelor degree in IT",
        extraction_mode="ocr",
        ocr_confidence=42.5,
        ocr_low_confidence=True,
    )
    assert item.low_confidence is True
    assert item.confidence_score == "red"
    assert any("review-queue" in n for n in item.confidence_notes)
    assert item.deadline_ad == "2027-01-15"
    assert item.deadline_bs is not None
    assert "Bachelor degree in IT" in item.requirements


# ---------------------------------------------------------------------------
# Crawlee deduplication, secret validation, and dry-run tests
# ---------------------------------------------------------------------------


def test_crawlee_deduplicate_by_url_and_content_hash():
    a = nc.IngestItem(
        source_id="s1",
        source_name="S1",
        source_url="https://example.com/job/1?utm_source=fb",
        canonical_url="https://example.com/job/1",
        content_hash="hash_a",
        dedupe_hash="d1",
        type="job",
        title="Accountant",
        organization="Org A",
        location="Kathmandu",
        category="Accounting",
    )
    dup_url = nc.IngestItem(
        source_id="s1",
        source_name="S1",
        source_url="https://example.com/job/1",
        canonical_url="https://example.com/job/1",
        content_hash="hash_different",
        dedupe_hash="d2",
        type="job",
        title="Accountant",
        organization="Org A",
        location="Kathmandu",
        category="Accounting",
    )
    dup_hash = nc.IngestItem(
        source_id="s2",
        source_name="S2",
        source_url="https://other.com/job/99",
        canonical_url="https://other.com/job/99",
        content_hash="hash_a",
        dedupe_hash="d3",
        type="job",
        title="Accountant",
        organization="Org A",
        location="Kathmandu",
        category="Accounting",
    )
    out = nc.deduplicate_items([a, dup_url, dup_hash])
    assert len(out) == 1
    assert out[0].canonical_url == "https://example.com/job/1"


def test_live_mode_fails_fast_without_secret(monkeypatch):
    monkeypatch.delenv("FIREBASE_SERVICE_ACCOUNT_JSON", raising=False)
    rc = nc.main(["--limit", "1"])
    assert rc == 2


def test_dry_run_writes_summary_to_agents_tmp(monkeypatch):
    async def fake_crawl(sources, *, per_source_limit=2):
        return (
            [
                nc.IngestItem(
                    source_id="demo",
                    source_name="Demo",
                    source_url="https://example.com/notice/1",
                    canonical_url="https://example.com/notice/1",
                    content_hash="h1",
                    dedupe_hash="d1",
                    type="job",
                    title="Officer",
                    organization="Nepal Org",
                    location="Kathmandu",
                    category="Other",
                )
            ],
            [{"source_id": "demo", "mode": "http", "items_staged": 1, "error": None}],
        )

    monkeypatch.setattr(nc, "crawl_sources", fake_crawl)
    rc = nc.main(["--dry-run", "--limit", "1"])
    assert rc == 0
    assert nc.DRY_RUN_SUMMARY_PATH.is_file()
    data = json.loads(nc.DRY_RUN_SUMMARY_PATH.read_text(encoding="utf-8"))
    assert data["dry_run"] is True
    assert data["items_count"] == 1

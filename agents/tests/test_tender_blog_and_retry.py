"""Tests for tender location/category/deadline, job-only field removal, blog section expansion, and Gemini 503 retry."""
import sys
from pathlib import Path

AGENTS_DIR = Path(__file__).resolve().parents[1]
if str(AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(AGENTS_DIR))

from config import (  # noqa: E402
    TENDER_SECTORS,
    DraftDocument,
    ScoutItem,
    extract_tender_location,
    normalize_tender_category,
)
from scout import _extract_detail_page  # noqa: E402
from verifier import verify_item  # noqa: E402
from writer_seo import (  # noqa: E402
    MIN_BLOG_WORDS,
    BlogOutlineAi,
    call_gemini_with_rate_limit,
    generate_blog_section_by_section,
    is_legal_or_safety_topic,
)

FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures"


class _FakeFetcher:
    def __init__(self, html: str):
        self.html = html

    def get(self, url: str, render: bool = False):
        return 200, self.html, "html"


def test_tender_location_extraction_never_defaults_to_kathmandu():
    loc1, exp1 = extract_tender_location("", "Pharmacy tender Rukum East hospital", "")
    assert loc1 == "Rukum East"
    assert exp1 is True

    loc2, exp2 = extract_tender_location("", "Construction of Chidichaur Football Ground", "Chhatrakot Rural Municipality, Gulmi")
    assert loc2 == "Gulmi"
    assert exp2 is True

    loc3, exp3 = extract_tender_location("", "Supply of Office Stationery", "Ministry of General Supplies")
    assert loc3 == "Nepal"
    assert exp3 is False


def test_tender_category_mapping_uses_portal_sectors_and_never_defaults_to_construction():
    cat_med = normalize_tender_category("Pharmacy tender Rukum East hospital", "Goods")
    assert cat_med == "Health & Medical"
    assert cat_med in TENDER_SECTORS

    cat_ground = normalize_tender_category("Construction of Chidichaur Football Ground", "Works")
    assert cat_ground == "Construction & Infrastructure"
    assert cat_ground in TENDER_SECTORS

    cat_it = normalize_tender_category("Procurement of Laptop Computers and Network Switch", "Goods")
    assert cat_it == "IT & Telecom"
    assert cat_it in TENDER_SECTORS

    cat_unknown = normalize_tender_category("Annual Supply of General Items", "")
    assert cat_unknown == "Supply & Procurement"
    assert cat_unknown in TENDER_SECTORS


def test_egp_fixture_deadline_location_and_missing_deadline_red_note():
    html_rukum = (FIXTURES_DIR / "egp_rukum_east.html").read_text(encoding="utf-8")
    detail = _extract_detail_page(
        _FakeFetcher(html_rukum),
        "https://bolpatra.gov.np/egp/projectDetail/501",
        "",
        detail_selector=".project-detail, main",
    )
    assert detail.get("deadline_ad") == "2026-12-30"
    assert detail.get("procurement_category") == "Goods"
    loc, _ = extract_tender_location(detail.get("location", ""), "Pharmacy tender Rukum East hospital", detail.get("organization", ""))
    assert loc == "Rukum East"
    assert normalize_tender_category("Pharmacy tender Rukum East hospital", detail.get("procurement_category", "")) == "Health & Medical"

    html_gulmi = (FIXTURES_DIR / "egp_chidichaur_gulmi.html").read_text(encoding="utf-8")
    detail_g = _extract_detail_page(
        _FakeFetcher(html_gulmi),
        "https://bolpatra.gov.np/egp/projectDetail/502",
        "",
        detail_selector=".project-detail, main",
    )
    assert detail_g.get("deadline_ad") == "2026-12-28"
    loc_g, _ = extract_tender_location(detail_g.get("location", ""), "Construction of Chidichaur Football Ground", detail_g.get("organization", ""))
    assert loc_g == "Gulmi"
    assert normalize_tender_category("Construction of Chidichaur Football Ground", detail_g.get("procurement_category", "")) == "Construction & Infrastructure"

    # Missing deadline keeps empty deadline_ad and red confidence note
    no_dl_item = ScoutItem(
        type="tender",
        source_id="caritas-nepal-notices",
        title="Supply of General Equipment",
        organization="Caritas Nepal",
        location="Lalitpur",
        category="Supply & Procurement",
        source_url="https://www.caritasnepal.org/notices/999",
        source_name="Caritas Nepal",
        raw_text="Invitation for bids without any stated deadline date.",
        deadline_ad="",
    )
    ver = verify_item(no_dl_item, existing_hashes=set(), rejected_domains={}, skip_http_check=True)
    assert ver.resolved_deadline_ad == ""
    assert ver.confidence_score == "red"
    assert any("No deadline stated" in n for n in ver.confidence_notes)


def test_tender_draft_omits_job_only_fields():
    draft = DraftDocument(
        type="tender",
        source_url="https://bolpatra.gov.np/egp/projectDetail/501",
        source_name="Nepal e-GP",
        dedupe_hash="abc123",
        title="Pharmacy tender Rukum East hospital",
        organization="Rukum East Hospital",
        location="Rukum East",
        category="Health & Medical",
        summary_en="Tender details.",
        job_type=None,
        experience_level=None,
        skills=None,
        seo_title="Pharmacy tender Rukum East hospital | JobsGhar",
        meta_description="Tender notice.",
        slug="pharmacy-tender-rukum-east-hospital",
    )
    dumped = draft.model_dump(exclude_none=True)
    assert "job_type" not in dumped
    assert "experience_level" not in dumped
    assert "skills" not in dumped


def test_blog_section_expansion_only_expands_shortest_sections(monkeypatch):
    item = ScoutItem(
        type="blog",
        source_id="blog",
        title="How to Verify Foreign Employment Agencies in Nepal",
        organization="JobsGhar Editorial",
        category="Job Search Safety",
        source_url="https://jobsghar.com/resume-builder",
        source_name="JobsGhar",
        fetched_sources=[
            {"title": "Official Guidance", "url": "https://dofe.gov.np/", "text": "Verify licence before paying any fee."}
        ],
    )
    assert is_legal_or_safety_topic(item) is True

    outline_prompts = []

    def mock_outline(prompt: str) -> BlogOutlineAi:
        outline_prompts.append(prompt)
        return BlogOutlineAi(
            intro_focus="How to verify agencies safely.",
            section_headings=[
                "Key Points",
                "Why Licence Verification Matters",
                "Step-by-Step Verification",
                "Documents to Inspect",
                "Warning Signs of Fraud",
                "Common Mistakes and How to Avoid Them",
            ],
            faq_questions=["Q1?", "Q2?", "Q3?", "Q4?"],
            conclusion_focus="Always verify before paying.",
            seo_title="Verify Foreign Employment Agencies | JobsGhar",
            meta_description="Guide to verifying agencies safely.",
            slug="verify-foreign-employment-agencies-nepal",
        )

    def mock_section(sec_name: str, prompt: str) -> str:
        # Make one section intentionally short (20 words) and others ~130 words so total < 1200 initially
        if sec_name == "Documents to Inspect":
            return " ".join(["word"] * 20)
        if sec_name == "Warning Signs of Fraud":
            return " ".join(["sign"] * 30)
        return " ".join(["guide"] * 130)

    expanded_calls = []

    def mock_expand(sec_name: str, cur_body: str, needed: int) -> str:
        expanded_calls.append(sec_name)
        return cur_body + " " + " ".join(["detail"] * (needed + 40))

    out = generate_blog_section_by_section(
        item,
        outline_fn=mock_outline,
        section_fn=mock_section,
        expand_section_fn=mock_expand,
        today_str="2026-12-20",
    )
    assert "verify with the relevant government department" in outline_prompts[0]
    assert len(expanded_calls) >= 1
    assert expanded_calls[0] == "Documents to Inspect"
    assert len(out.summary_en.split()) >= MIN_BLOG_WORDS


def test_gemini_503_retries_5_times_with_backoff_and_fallback(monkeypatch):
    monkeypatch.setenv("GEMINI_RETRY_BASE_SEC", "10.0")
    monkeypatch.setenv("GEMINI_MIN_INTERVAL_SEC", "0.0")
    sleeps: list[float] = []
    monkeypatch.setattr("writer_seo.time.sleep", lambda s: sleeps.append(s))

    attempts = {"primary": 0, "fallback": 0}

    def primary():
        attempts["primary"] += 1
        raise RuntimeError("503 UNAVAILABLE: high demand")

    def fallback():
        attempts["fallback"] += 1
        return "ok-from-fallback"

    res = call_gemini_with_rate_limit(
        primary,
        label="test-503",
        max_retries=5,
        fallback_fn=fallback,
    )
    assert res == "ok-from-fallback"
    assert attempts["primary"] == 5
    assert attempts["fallback"] == 1
    assert len(sleeps) == 5
    # Exponential backoff: ~10s, ~20s, ~40s, ~80s, ~160s (+ up to 20% jitter)
    assert 10.0 <= sleeps[0] <= 12.5
    assert 20.0 <= sleeps[1] <= 25.0
    assert 40.0 <= sleeps[2] <= 50.0

"""Tests for issuer classification, notice subtypes, apply-route priority, sorting before caps, notice docs, and disabled sources."""
import sys
from pathlib import Path

AGENTS_DIR = Path(__file__).resolve().parents[1]
if str(AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(AGENTS_DIR))

import yaml  # noqa: E402
from config import ScoutItem, classify_apply_route, classify_issuer, classify_work_type  # noqa: E402
from link_extractor import extract_links_from_html  # noqa: E402
from metadata_extractor import detect_notice_subtype  # noqa: E402
from scout import prioritize_items_for_quota  # noqa: E402
from writer_seo import TenderAiExtraction, format_tender_output  # noqa: E402

FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures"


def test_classify_issuer_all_categories():
    # Exact single-line bug-fix cases
    assert (
        classify_issuer(
            "ABC Construction Pvt. Ltd.",
            "",
            "Request for quotation for road works in Koshi Province, payment on 5% commission basis.",
        )
        == "private"
    )
    assert (
        classify_issuer(
            "Sunrise Foods Pvt Ltd",
            "",
            "EOI for distributors. Registered with the Ministry of Industry as required.",
        )
        == "private"
    )
    assert classify_issuer("Provincial Government Koshi", "", "Notice") == "government"
    assert classify_issuer("Nepal Red Cross Society", "", "") in ("ngo", "unknown")
    assert (
        classify_issuer(
            "Everest Tech Solutions Pvt Ltd",
            "",
            "Consultancy Notice. Must coordinate with Ministry and Province offices.",
        )
        == "private"
    )
    assert classify_issuer("", "", "Government of Nepal Ministry of Health\nInvitation for bids") == "government"
    long_line_300 = ("Invitation for supply of materials across Koshi Province " * 6)[:300]
    assert classify_issuer("", "", long_line_300) == "unknown"

    # Prior cases
    assert (
        classify_issuer(
            "Himalayan Agro Pvt. Ltd.",
            "himalayanagro.com",
            "Tender Notice\nBidders who wish to participate may submit proposals.",
        )
        == "private"
    )
    assert classify_issuer("Rukum East Hospital", "", "") == "unknown"
    assert classify_issuer("Kathmandu Metropolitan City", "kathmandu.gov.np", "") == "government"
    assert classify_issuer("Rukum East Hospital", "", "Public Entity: Rukum East Hospital") == "government"
    assert (
        classify_issuer(
            "Nepal Traders Company",
            "nepaltraders.com",
            "Supply of Goods\nThis notice covers Province deliveries, Ministry registration, commission terms, and bidders who apply.",
        )
        == "private"
    )
    assert classify_issuer("Nabil Bank Limited", "nabilbank.com", "") == "bank"
    assert classify_issuer("Heifer International Nepal", "heifernepal.org", "") == "ingo"
    assert classify_issuer("Plan International Nepal", "plan-international.org", "") == "ingo"
    assert classify_issuer("UNDP Nepal", "undp.org", "") == "un"
    assert classify_issuer("World Health Organization", "", "") == "un"
    assert classify_issuer("PACE-Nepal", "pacenepal.org", "") == "ngo"
    assert classify_issuer("Caritas Nepal", "caritasnepal.org", "international NGO") == "ingo"
    assert classify_issuer("Ministry of Health", "mohp.gov.np", "") == "government"
    assert classify_issuer("Chhatrakot Rural Municipality", "example.org", "") == "government"
    assert classify_issuer("Some Body", "example.gov.np", "") == "government"
    assert classify_issuer("", "", "") == "unknown"
    assert classify_issuer("XYZ Entity", "example.org", "general notice") == "unknown"


def test_classify_work_type_and_civil_works_filter():
    assert classify_work_type("Construction of Chidichaur Football Ground", "") == "civil_works"
    assert classify_work_type("Design and supervision consultancy for building", "") == "consultancy"
    assert classify_work_type("Supply of office furniture", "") == "goods"
    assert classify_work_type("EOI for vendor listing", "") == "eoi_vendor"
    assert classify_work_type("Road upgrade works", "") == "civil_works"
    assert classify_work_type("Supply of construction materials", "") == "goods"
    assert classify_work_type("Security services for office", "") == "services"


def test_detect_notice_subtype_covers_all_notice_types():
    assert detect_notice_subtype("Request for Quotation (RFQ) for Laptops", "") == "rfq"
    assert detect_notice_subtype("Expression of Interest (EOI) for Baseline Study", "") == "eoi"
    assert detect_notice_subtype("Request for Proposal (RFP) for Audit", "") == "rfp"
    assert detect_notice_subtype("Sealed Quotation for Office Furniture", "") == "quotation"
    assert detect_notice_subtype("Consultancy Services for Mid-Term Evaluation", "") == "consultancy"
    assert detect_notice_subtype("Invitation for Bid: Supply of Generators", "") == "bid"
    assert detect_notice_subtype("Procurement Notice for Annual Supply", "") == "other"


def test_classify_apply_route_priority():
    assert classify_apply_route(application_email="hr@company.com") == ("direct", 1)
    assert classify_apply_route(apply_url="https://forms.gle/abc123") == ("direct", 1)
    assert classify_apply_route(apply_url="https://employer.com/careers/apply") == ("direct", 1)
    assert classify_apply_route(apply_url="https://kumarijob.com/job/1", apply_via_portal=True) == ("portal", 2)
    assert classify_apply_route() == ("none", 3)


def test_prioritize_items_for_quota_direct_wins_limited_slots():
    portal_item = ScoutItem(
        type="job", source_id="kumarijob", title="Portal Job", organization="Org A",
        source_url="https://kumarijob.com/1", source_name="Kumari", apply_route="portal", priority_rank=2, posted_at="2026-12-20",
    )
    none_item = ScoutItem(
        type="job", source_id="kumarijob", title="No Link Job", organization="Org B",
        source_url="https://kumarijob.com/2", source_name="Kumari", apply_route="none", priority_rank=3, posted_at="2026-12-20",
    )
    direct_item = ScoutItem(
        type="job", source_id="kumarijob", title="Direct Email Job", organization="Org C",
        source_url="https://kumarijob.com/3", source_name="Kumari", apply_route="direct", priority_rank=1, posted_at="2026-12-19",
    )
    winners = prioritize_items_for_quota([portal_item, none_item, direct_item], limit=1)
    assert len(winners) == 1
    assert winners[0].title == "Direct Email Job"


def test_ngo_notice_fixture_document_and_submission_extraction():
    html = (FIXTURES_DIR / "ngo_notice_rfq.html").read_text(encoding="utf-8")
    url = "https://www.caritasnepal.org/notices/rfq-solar-2026"
    harvest = extract_links_from_html(html, url, detail_selector=".notice-detail, main")

    doc_urls = [d.url for d in harvest.document_links]
    assert "https://www.caritasnepal.org/wp-content/uploads/2026/12/tor-solar-cold-storage.pdf" in doc_urls
    assert "https://www.caritasnepal.org/wp-content/uploads/2026/12/rfq-form-2026.pdf" in doc_urls
    assert all(d.file_ext == "pdf" for d in harvest.document_links)

    item = ScoutItem(
        type="tender",
        source_id="caritas-nepal-notices",
        title="Request for Quotation (RFQ): Supply of Solar Cold Storage Units",
        organization="Caritas Nepal",
        location="Lalitpur",
        category="Energy & Hydropower",
        source_url=url,
        source_name="Caritas Nepal",
        raw_text=html,
        apply_url=harvest.apply_url,
        application_email="procurement@caritasnepal.org",
        closing_time="5:00 PM NPT",
        document_links=[d.to_dict() for d in harvest.document_links],
        notice_subtype="rfq",
    )
    ai = TenderAiExtraction(
        tender_title="Request for Quotation (RFQ): Supply of Solar Cold Storage Units",
        procuring_entity="Caritas Nepal",
        project_location="Lalitpur",
        closing_date_ad="2026-12-30",
        full_details="Supply of solar cold storage units. Send to procurement@caritasnepal.org.",
        seo_title="RFQ Solar Cold Storage | JobsGhar",
        meta_description="RFQ notice from Caritas Nepal.",
        slug="rfq-solar-cold-storage-caritas",
    )
    out = format_tender_output(ai, item, deadline_ad="2026-12-30")
    assert out.apply_route == "direct"
    assert out.priority_rank == 1
    assert out.missing_docs is False
    assert "procurement@caritasnepal.org" in out.how_to_apply
    assert "2026-12-30 5:00 PM NPT" in out.how_to_apply


def test_disabled_sources_do_not_run():
    cfg = yaml.safe_load((AGENTS_DIR / "sources.yaml").read_text(encoding="utf-8"))
    by_id = {s["id"]: s for s in cfg["sources"]}
    assert by_id["bolpatra-egp"]["enabled"] is False
    assert by_id["ppmo-official"]["enabled"] is False
    enabled_tenders = [s["id"] for s in cfg["sources"] if s.get("type") == "tender" and s.get("enabled")]
    assert "bolpatra-egp" not in enabled_tenders
    assert "ppmo-official" not in enabled_tenders
    assert "caritas-nepal-notices" in enabled_tenders

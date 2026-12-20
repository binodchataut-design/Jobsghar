"""Tests for link harvesting scope, junk filtering, labels, apply priority, e-GP docs, and URL preservation."""
import sys
from pathlib import Path

AGENTS_DIR = Path(__file__).resolve().parents[1]
if str(AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(AGENTS_DIR))

from config import ScoutItem  # noqa: E402
from link_extractor import extract_links_from_html, is_junk_link  # noqa: E402
from writer_seo import JobAiExtraction, ensure_body_links_preserved, format_job_output  # noqa: E402

FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures"


def test_is_junk_link_filters_portal_junk_and_keeps_company_links():
    page = "https://www.kumarijob.com/some-company/12345-officer"
    junk_cases = [
        ("https://www.kumarijob.com/about-us", "About Us"),
        ("https://www.kumarijob.com/faq", "FAQs"),
        ("https://www.kumarijob.com/jobplan", "Job Post Pricing"),
        ("https://www.kumarijob.com/release-notes", "Release Notes"),
        ("https://www.kumarijob.com/account-deletion", "Account Deletion"),
        ("https://www.kumarijob.com/contact", "Contact Us"),
        ("https://play.google.com/store/apps/details?id=com.kumarijob", "Play Store"),
        ("https://apps.apple.com/app/kumarijob/id1", "App Store"),
        ("https://www.facebook.com/kumarijob", "Facebook"),
        ("https://www.facebook.com/sharer/sharer.php?u=https://www.kumarijob.com/x", "Share"),
        ("mailto:undefined", "Email"),
        ("javascript:void(0)", "Click"),
        ("#section", "Jump"),
        ("https://www.kumarijob.com/employer/other-org", "Other Employer"),
        ("https://www.kumarijob.com/another-org/99999-other-job", "Other Job"),
        ("https://bolpatra.gov.np/egp/searchProject", "Back to projects"),
    ]
    for url, lbl in junk_cases:
        assert is_junk_link(url, lbl, page) is True, f"Expected junk: {url} ({lbl})"

    # Hiring company's own website and social page in body must NOT be dropped
    assert is_junk_link("https://himalayanagro.com.np/careers", "Himalayan Agro", page) is False
    assert is_junk_link("https://www.facebook.com/himalayanagro.nepal", "Company Facebook", page) is False


def test_kumari_live_fixture_drops_junk_and_sets_portal_apply():
    html = (FIXTURES_DIR / "kumari_job.html").read_text(encoding="utf-8")
    url = "https://www.kumarijob.com/himmalagari-travel-and-tours-pvt-ltd/78645-sale-and-marketing-manager"
    harvest = extract_links_from_html(
        html,
        url,
        detail_selector="section, .job-description, .job-detail, .job-details, main, article",
    )
    all_urls = [c.url.lower() for c in harvest.candidates]
    for bad in ("play.google.com", "apps.apple.com", "/about", "/faq", "/jobplan", "/release-notes", "/account-deletion", "mailto:undefined"):
        assert not any(bad in u for u in all_urls), f"Junk survived: {bad} in {all_urls}"
    for c in harvest.candidates:
        assert c.label.strip().lower() != "link", f"Generic 'Link' label found on {c.url}"
    assert harvest.apply_url == url or harvest.emails or harvest.apply_via_portal


def test_jobejee_fixture_preserves_company_links_pdf_email_and_no_junk():
    html = (FIXTURES_DIR / "jobejee_job.html").read_text(encoding="utf-8")
    url = "https://www.jobejee.com/jobs/senior-accountant-123"
    harvest = extract_links_from_html(html, url, detail_selector=".job-description, .job-detail, main")

    ref_urls = [r.url for r in harvest.reference_links]
    doc_urls = [d.url for d in harvest.document_links]
    all_urls = [c.url for c in harvest.candidates]

    assert "https://himalayanagro.com.np/careers" in ref_urls
    assert "https://www.facebook.com/himalayanagro.nepal" in ref_urls
    assert "https://himalayanagro.com.np/files/senior-accountant-jd.pdf" in doc_urls
    assert harvest.document_links[0].file_ext == "pdf"
    assert "hr@himalayanagro.com.np" in harvest.emails
    # Priority (a): mailto/email in body beats portal apply
    assert harvest.apply_url == "mailto:hr@himalayanagro.com.np"
    assert harvest.apply_via_portal is False

    for bad in ("play.google.com", "apps.apple.com", "/about-us", "/faq", "/pricing", "other-role-888", "other-company", "facebook.com/jobejee", "mailto:undefined"):
        assert not any(bad in u for u in all_urls), f"Junk survived: {bad}"
    for c in harvest.candidates:
        assert c.label.strip().lower() != "link"


def test_kantipur_fixture_form_apply_and_bare_url_label():
    html = (FIXTURES_DIR / "kantipur_job.html").read_text(encoding="utf-8")
    url = "https://kantipurjob.com/jobs/civil-engineer-123"
    harvest = extract_links_from_html(html, url, detail_selector=".job-description, .job-detail, main")

    assert harvest.apply_url == "https://forms.gle/koshiHydroApply2026"
    assert harvest.apply_via_portal is False
    ref_urls = [r.url for r in harvest.reference_links]
    assert "https://koshihydro.com.np/projects/phase2" in ref_urls
    for c in harvest.candidates:
        assert c.label.strip().lower() != "link"


def test_egp_fixture_drops_back_to_projects_and_sets_login_note():
    html = (FIXTURES_DIR / "egp_project.html").read_text(encoding="utf-8")
    url = "https://bolpatra.gov.np/egp/projectDetail/12345"
    harvest = extract_links_from_html(html, url, detail_selector=".project-detail, main")

    all_labels = [c.label.lower() for c in harvest.candidates]
    assert not any("back to projects" in lbl for lbl in all_labels)
    assert harvest.document_links == []
    assert harvest.access_note == "bidding documents require e-GP login"


def test_portal_apply_sets_apply_via_portal_and_clears_missing_apply_url():
    html = """
    <main><div class="job-detail">
      <h1>Office Assistant</h1>
      <p>Apply through the portal below.</p>
      <a href="https://www.kumarijob.com/apply/78645">Apply Now</a>
    </div></main>
    """
    url = "https://www.kumarijob.com/abc-company/78645-office-assistant"
    harvest = extract_links_from_html(html, url, detail_selector=".job-detail, main")
    assert harvest.apply_url == url
    assert harvest.apply_via_portal is True

    item = ScoutItem(
        type="job",
        source_id="kumarijob",
        title="Office Assistant",
        organization="ABC Company",
        source_url=url,
        source_name="Kumari Job",
        raw_text="Apply through the portal.",
        apply_url=harvest.apply_url,
        apply_via_portal=harvest.apply_via_portal,
    )
    ai = JobAiExtraction(
        full_details="## Overview\nOffice Assistant at ABC Company.",
        seo_title="Office Assistant | JobsGhar",
        meta_description="Office Assistant at ABC Company.",
        slug="office-assistant-abc",
    )
    out = format_job_output(ai, item)
    assert out.apply_via_portal is True
    assert out.missing_apply_url is False


def test_ensure_body_links_preserved_reinserts_dropped_urls_and_emails():
    source_text = (
        "Visit [Himalayan Agro Careers](https://himalayanagro.com.np/careers) "
        "and send CV to hr@himalayanagro.com.np. "
        "Also ignore [About Us](https://www.kumarijob.com/about-us)."
    )
    rewritten_missing = "## Overview\nWe are hiring a Senior Accountant in Kathmandu."
    fixed = ensure_body_links_preserved(
        rewritten_missing,
        source_text,
        page_url="https://www.kumarijob.com/himalayan-agro/123-accountant",
        extra_emails=["hr@himalayanagro.com.np"],
    )
    assert "[Himalayan Agro Careers](https://himalayanagro.com.np/careers)" in fixed
    assert "hr@himalayanagro.com.np" in fixed
    assert "kumarijob.com/about-us" not in fixed

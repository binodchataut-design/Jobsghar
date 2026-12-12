"""Tests for Email/Password Firestore REST client, ENABLE_SOCIAL_CARDS gating, URL dedupe, blog drafts, and source isolation."""

from __future__ import annotations

import time

import scout
from config import (
    FirestoreRestClient,
    ScoutItem,
    compute_canonical_doc_id,
    is_social_cards_enabled,
    normalize_url,
)
from social_card import maybe_generate_social_card
from verifier import verify_item


def test_normalize_url_strips_tracking_params_fragment_and_trailing_slash():
    u1 = "https://MeroJob.com/account-executive-111/?utm_source=fb&utm_medium=cpc&fbclid=abc#apply"
    u2 = "https://merojob.com/account-executive-111"
    assert normalize_url(u1) == u2
    assert compute_canonical_doc_id(u1, "A", "B", "2099-01-01") == compute_canonical_doc_id(
        u2, "A", "B", "2099-01-02"
    )


def test_social_cards_disabled_by_default(monkeypatch):
    monkeypatch.delenv("ENABLE_SOCIAL_CARDS", raising=False)
    assert is_social_cards_enabled() is False
    path, url = maybe_generate_social_card(
        content_type="job",
        title="Software Engineer",
        organization="Himal Tech",
        location="Kathmandu",
        deadline_ad="2099-12-31",
        slug="software-engineer",
    )
    assert path is None and url is None


def test_blog_validation_never_requires_job_only_fields():
    blog = ScoutItem(
        type="blog",
        title="Lok Sewa Section Officer Syllabus 2083 Update",
        organization="",
        location="Nepal",
        category="Career Advice",
        source_url="https://jobsghar.com/resume-builder",
        source_name="JobsGhar Editorial Scout",
        source_trusted=True,
        raw_text="Complete breakdown of Lok Sewa syllabus changes.",
        salary="",
        deadline_ad="",
        fetched_sources=[
            {"url": "https://psc.gov.np/syllabus/section-officer", "title": "PSC Syllabus", "text": "Official syllabus", "fetched_on": "2026-12-11"}
        ],
    )
    res = verify_item(blog, existing_hashes=set(), rejected_domains={}, skip_http_check=True)
    assert res.accepted is True
    assert res.resolved_deadline_ad == ""
    assert res.confidence_score == "yellow"  # AI blog drafts are never green


def test_run_pipeline_stages_blogs_as_draft_without_social_cards(monkeypatch):
    monkeypatch.delenv("ENABLE_SOCIAL_CARDS", raising=False)
    import run_pipeline as rp
    from writer_seo import BlogAiExtraction, format_blog_output

    sourced_blog = ScoutItem(
        type="blog",
        source_id="merojob-blog",
        title="Social Security Fund Benefits Guide for Nepal",
        organization="JobsGhar Editorial",
        location="Nepal",
        category="Career Advice",
        source_url="https://ssf.gov.np/pages/scheme-1-limits",
        source_name="JobsGhar Editorial Scout",
        source_trusted=True,
        fetched_sources=[
            {"url": "https://ssf.gov.np/pages/scheme-1-limits", "title": "SSF", "text": "OPD 25000 80%", "fetched_on": "2026-12-11"}
        ],
    )

    def fake_writer(item, deadline_ad, retry_feedback=""):
        if item.type == "blog":
            return (
                format_blog_output(
                    BlogAiExtraction(body_markdown=_make_valid_blog_body(extra_words=1250)),
                    item,
                ),
                None,
            )
        return None, "Skipped in blog-only test"

    monkeypatch.setattr(rp, "run_scout", lambda **kw: ([sourced_blog], []))
    monkeypatch.setattr(rp, "generate_writer_seo", fake_writer)
    drafts = rp.run_pipeline(mode="test", dry_run=True, offline=True)
    blogs = [d for d in drafts if d.type == "blog"]
    assert len(blogs) == 1
    assert all(b.status == "draft" for b in blogs)
    assert all(d.social_card_url is None for d in drafts)


def test_source_scrape_exception_is_isolated(monkeypatch):
    calls: list[str] = []

    def fake_discover(fetcher, src, per_source_limit, known_urls=None):
        calls.append(src["id"])
        if src["id"] == "broken-portal":
            raise RuntimeError("Simulated Cloudflare crash")
        return [], scout.SourceRunStat(
            source_id=src["id"],
            name=src["name"],
            tier=src["tier"],
            type=src["type"],
            url=src["url"],
            http_status=200,
        )

    class FakeFetcher:
        def __init__(self, timeout=10.0):
            pass

        def close(self):
            pass

    monkeypatch.setattr(scout, "_ResilientFetcher", FakeFetcher)
    monkeypatch.setattr(scout, "_discover_source_candidates", fake_discover)
    monkeypatch.setenv("AGENT_REQUEST_DELAY_SEC", "0")
    monkeypatch.setattr(
        scout,
        "load_sources_config",
        lambda path=scout.SOURCES_PATH: {
            "sources": [
                {"id": "broken-portal", "name": "Broken", "tier": 1, "type": "tender", "url": "https://a.test", "enabled": True},
                {"id": "healthy-portal", "name": "Healthy", "tier": 2, "type": "job", "url": "https://b.test", "enabled": True},
            ],
            "blog_topics": [],
            "blog_discovery_sources": [],
        },
    )
    _, stats = scout.run_scout(per_source_limit=1, blog_limit=0, allow_offline_fallback=False)
    assert calls == ["broken-portal", "healthy-portal"]
    broken_stat = next(s for s in stats if s.source_id == "broken-portal")
    assert broken_stat.last_error and "Simulated Cloudflare crash" in broken_stat.last_error


def test_firestore_rest_client_sign_in_refresh_and_upsert(monkeypatch, capsys):
    requests_made: list[tuple[str, str, dict | None]] = []

    class FakeResp:
        def __init__(self, status_code: int, payload: dict | list):
            self.status_code = status_code
            self._payload = payload
            self.text = str(payload)

        def json(self):
            return self._payload

    class FakeHttp:
        def __init__(self, timeout=20.0, follow_redirects=False):
            assert follow_redirects is False

        def get(self, url, headers=None, params=None):
            requests_made.append(("GET", url, params))
            assert headers and headers["Authorization"].startswith("Bearer tok-")
            return FakeResp(404, {})

        def post(self, url, json=None, data=None, headers=None):
            requests_made.append(("POST", url, json or data))
            if "signInWithPassword" in url:
                return FakeResp(
                    200,
                    {
                        "idToken": "tok-1",
                        "refreshToken": "ref-1",
                        "localId": "Yp8pGScqUReH5lLhJ1PlSOx8Eui2",
                        "email": "bot@jobsghar.com",
                    },
                )
            if "securetoken.googleapis.com" in url:
                return FakeResp(200, {"id_token": "tok-2", "refresh_token": "ref-2"})
            if ":runQuery" in url:
                assert headers and headers["Authorization"].startswith("Bearer tok-")
                assert json == {"structuredQuery": {"from": [{"collectionId": "drafts"}]}}
                return FakeResp(200, [{"readTime": "2026-12-11T00:00:00Z"}])
            if ":commit" in url:
                assert headers and headers["Authorization"].startswith("Bearer tok-")
                return FakeResp(200, {"writeResults": [{}]})
            return FakeResp(404, {})

    monkeypatch.setattr("config.httpx.Client", FakeHttp)
    client = FirestoreRestClient(
        project_id="abstract-design-7wx5p",
        database_id="(default)",
        api_key="test-key",
        email="bot@jobsghar.com",
        password="secret",
    )
    out = capsys.readouterr().out
    assert client.uid == "Yp8pGScqUReH5lLhJ1PlSOx8Eui2"
    assert "uid=Yp8pGScqUReH5lLhJ1PlSOx8Eui2" in out
    assert "email=bot@jobsghar.com" in out
    assert "secret" not in out and "tok-1" not in out
    assert client.list_documents("drafts") == []
    assert any(m == "POST" and ":runQuery" in u for m, u, _ in requests_made)
    assert client.get_document("drafts", "missing") is None

    # Simulate > 50 minutes elapsed so token refreshes automatically
    client._token_obtained_at = time.monotonic() - (51 * 60)
    client.upsert_document("drafts", "a" * 64, {"title": "Test"}, server_timestamp_fields=["created_at"])
    assert client._id_token == "tok-2"
    assert any("securetoken.googleapis.com" in u for _, u, _ in requests_made)
    assert any(":commit" in u for _, u, _ in requests_made)


def test_firestore_write_error_raises_loudly_with_path_and_status(monkeypatch):
    import pytest

    class FakeResp:
        def __init__(self, status_code: int, text: str, payload: dict | None = None):
            self.status_code = status_code
            self.text = text
            self._payload = payload or {}

        def json(self):
            return self._payload

    class FakeHttp:
        def __init__(self, timeout=20.0, follow_redirects=False):
            pass

        def post(self, url, json=None, data=None, headers=None):
            if "signInWithPassword" in url:
                return FakeResp(
                    200,
                    "ok",
                    {"idToken": "tok-1", "refreshToken": "ref-1", "localId": "uid-bot-1"},
                )
            return FakeResp(403, '{"error":{"message":"Missing or insufficient permissions."}}')

    monkeypatch.setattr("config.httpx.Client", FakeHttp)
    client = FirestoreRestClient(
        project_id="abstract-design-7wx5p",
        database_id="(default)",
        api_key="test-key",
        email="bot@jobsghar.com",
        password="secret",
    )
    with pytest.raises(RuntimeError) as exc_info:
        client.upsert_document("drafts", "b" * 64, {"title": "Test"})
    msg = str(exc_info.value)
    assert "HTTP 403" in msg
    assert "uid=uid-bot-1" in msg
    assert "drafts/" + "b" * 64 in msg
    assert "Missing or insufficient permissions" in msg


def test_deterministic_listing_order_and_sidebar_exclusion():
    html = """<html><body>
      <header><a href="/job/nav-link-1">Navigation Job Link</a></header>
      <aside class="sidebar"><a href="/job/sidebar-featured-9">Featured Sidebar Job</a></aside>
      <main class="job-list">
        <a href="/job/first-newest-101">First Newest Role</a>
        <a href="/job/second-role-102">Second Listed Role</a>
        <a href="/job/first-newest-101?utm_source=fb">Duplicate With Tracking</a>
        <a href="/job/third-role-103">Third Listed Role</a>
      </main>
      <footer><a href="/job/footer-link-999">Footer Link</a></footer>
    </body></html>"""

    class FakeFetcher:
        def get(self, url, render=False):
            return 200, html, None

    src = {
        "id": "demo",
        "name": "Demo Portal",
        "tier": 2,
        "type": "job",
        "url": "https://demo.np/",
        "enabled": True,
        "list_container_selector": "main.job-list",
        "url_include_patterns": ["/job/"],
    }
    cands, _ = scout._discover_source_candidates(FakeFetcher(), src, per_source_limit=3)
    urls = [c[0] for c in cands]
    assert urls == [
        "https://demo.np/job/first-newest-101",
        "https://demo.np/job/second-role-102",
        "https://demo.np/job/third-role-103",
    ]


def test_normalizers_skills_and_job_quality_gate(monkeypatch):
    from config import (
        extract_dictionary_skills,
        normalize_job_category,
        normalize_nepal_location,
    )
    from verifier import verify_draft_quality
    from writer_seo import (
        DEFAULT_GEMINI_MODEL,
        BlogAiExtraction,
        JobAiExtraction,
        TenderAiExtraction,
        WriterSeoOutput,
        format_blog_output,
        format_job_output,
        format_tender_output,
        generate_writer_seo,
    )

    assert DEFAULT_GEMINI_MODEL == "gemini-3.5-flash-lite"
    assert normalize_nepal_location("Narayangarh, Chitwan") == "Chitwan"
    assert normalize_nepal_location("Pokhara") == "Kaski"
    assert normalize_job_category("Other", "Senior React & Node.js Developer") == "IT"
    assert normalize_job_category("Other", "Accounts Officer with Tally and VAT") == "Banking & Finance"
    skills = extract_dictionary_skills("Must know Tally Prime, VAT, TDS, and MS Excel.")
    assert "Tally" in skills and "VAT" in skills and "TDS" in skills and "MS Excel" in skills

    good_job = ScoutItem(
        type="job",
        title="Accounts Officer",
        organization="Himalayan Finance Ltd.",
        location="Chitwan",
        category="Banking & Finance",
        source_url="https://merojob.com/accounts-officer-55",
        source_name="MeroJob",
        raw_text="Manage daily VAT and TDS filings using Tally Prime and MS Excel. Prepare monthly financial statements and bank reconciliation reports for audit.",
        detail_fetched=True,
        deadline_ad="2099-12-31",
    )

    # Without GEMINI_API_KEY, jobs & tenders must be skipped (never fallback to raw text)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    skipped_out, skip_reason = generate_writer_seo(good_job, "2099-12-31")
    assert skipped_out is None and skip_reason

    # Full-details job format: whole notice stored in summary_en, secondary fields empty, '###' normalized to '##'
    job_full_details = (
        "Himalayan Finance Ltd. is seeking an Accounts Officer in Chitwan to oversee daily bookkeeping and tax compliance.\n\n"
        "## Key Responsibilities\n"
        "- Manage daily VAT and TDS filings in Tally Prime.\n"
        "- Prepare monthly financial statements and bank reconciliations.\n\n"
        "## Requirements\n"
        "- Bachelor degree in Management (BBS/BBA).\n"
        "- 2+ years of accounting experience with Tally Prime and MS Excel.\n\n"
        "## How to Apply\n"
        "Please login to the portal and submit your updated CV before 2099-12-31."
    )
    job_ai = JobAiExtraction(
        job_title="Accounts Officer",
        company_name="Himalayan Finance Ltd.",
        category="Banking & Finance",
        full_details=job_full_details,
        responsibilities=["Manage daily VAT and TDS filings in Tally Prime."],
        requirements=["Bachelor degree in Management (BBS/BBA)."],
    )
    formatted_job = format_job_output(job_ai, good_job, "2099-12-31")
    assert "###" not in formatted_job.summary_en
    assert "## Key Responsibilities" in formatted_job.summary_en
    assert "BBS/BBA" in formatted_job.summary_en
    assert "login to the portal" in formatted_job.summary_en
    assert formatted_job.summary_np == ""
    assert formatted_job.requirements == []
    assert formatted_job.requirements_text == ""
    assert formatted_job.about_company == ""
    assert formatted_job.how_to_apply == ""
    assert formatted_job.social_caption_fb == "" and formatted_job.social_caption_tg == ""
    assert formatted_job.extracted_category == "Banking & Finance"
    assert formatted_job.text_truncated is False
    ok, reason = verify_draft_quality(good_job, formatted_job)
    assert ok is True, reason

    # Truncation flag set when full_details > 15000 chars or source_text_truncated is True
    long_ai = JobAiExtraction(
        job_title="Accounts Officer",
        company_name="Himalayan Finance Ltd.",
        category="Banking & Finance",
        full_details="Line one\nLine two\n" + ("A" * 15500),
    )
    fmt_long = format_job_output(long_ai, good_job, "2099-12-31")
    assert len(fmt_long.summary_en) == 15000
    assert fmt_long.text_truncated is True

    # Hallucinated job_title/company_name not present in page text must be ignored
    hallucinated = JobAiExtraction(
        job_title="Fake Astronaut",
        company_name="Imaginary Corp",
        category="Sales & Marketing",
        full_details="Line 1\nLine 2\nLine 3 " + ("detail " * 40),
    )
    fmt_h = format_job_output(hallucinated, good_job, "")
    assert fmt_h.extracted_title == ""
    assert fmt_h.extracted_company == ""
    assert fmt_h.extracted_category == "Sales & Marketing"
    assert "Deadline:" not in fmt_h.meta_description

    # Full-details tender format: whole notice stored in summary_en, secondary fields empty
    good_tender = ScoutItem(
        type="tender",
        title="Supply of Solar Street Lights",
        organization="Pokhara Metropolitan City",
        location="Kaski",
        category="Energy & Hydropower",
        source_url="https://bolpatra.gov.np/egp/notice/1",
        source_name="Nepal e-GP / Bolpatra",
        raw_text="Sealed bids invited for supply and installation of solar street lights.",
        detail_fetched=True,
        deadline_ad="2099-12-31",
    )
    tender_ai = TenderAiExtraction(
        full_details=(
            "Pokhara Metropolitan City invites electronic bids for supplying solar street lights across Wards 1-10.\n\n"
            "## Scope of Work\n"
            "- Supply 200 LED solar street light poles.\n"
            "- Install and commission with 2-year warranty.\n\n"
            "## Submission Details\n"
            "- Submit e-bid via bolpatra.gov.np before 12:00 PM."
        ),
    )
    formatted_tender = format_tender_output(tender_ai, good_tender, "2099-12-31")
    assert "###" not in formatted_tender.summary_en
    assert "## Scope of Work\n- Supply 200 LED" in formatted_tender.summary_en
    assert "## Submission Details\n- Submit e-bid" in formatted_tender.summary_en
    assert formatted_tender.summary_np == ""
    assert formatted_tender.requirements == []
    assert formatted_tender.requirements_text == ""
    assert formatted_tender.about_company == ""
    assert formatted_tender.how_to_apply == ""
    assert formatted_tender.social_caption_fb == "" and formatted_tender.social_caption_tg == ""
    ok_t, reason_t = verify_draft_quality(good_tender, formatted_tender)
    assert ok_t is True, reason_t

    # Blogs keep ## and ### headings, and skip when GEMINI_API_KEY is missing
    blog_item = ScoutItem(
        type="blog",
        title="Lok Sewa CV Checklist",
        organization="JobsGhar Editorial",
        location="Nepal",
        category="CV & Cover Letter",
        source_url="https://jobsghar.com/resume-builder",
        source_name="JobsGhar Editorial Scout",
        source_trusted=True,
    )
    blog_skipped, blog_reason = generate_writer_seo(blog_item, "")
    assert blog_skipped is None and blog_reason
    formatted_blog = format_blog_output(
        BlogAiExtraction(body_markdown=_make_valid_blog_body(extra_words=1250)),
        blog_item,
    )
    assert "## Key Points" in formatted_blog.summary_en and "### Step 1:" in formatted_blog.summary_en
    assert verify_draft_quality(blog_item, formatted_blog)[0] is True

    # Quality gate rejects jobs with < 200 chars or < 3 non-empty lines, equal title/company, and forbidden tokens
    too_short = WriterSeoOutput(summary_en="Short line 1\nShort line 2\nShort line 3")
    assert verify_draft_quality(good_job, too_short)[0] is False

    too_few_lines = WriterSeoOutput(summary_en="One long line without enough line breaks " + ("word " * 50))
    assert verify_draft_quality(good_job, too_few_lines)[0] is False

    # 'Login' and 'Sign up' are now allowed in real notices (e.g. 'login to apply')
    login_notice = WriterSeoOutput(
        summary_en=(
            "Himalayan Finance Ltd. is hiring an Accounts Officer in Chitwan for full-time accounting operations.\n"
            "## How to Apply\n"
            "- Please login or sign up on the official career portal and upload your CV and transcripts before the deadline."
        )
    )
    assert verify_draft_quality(good_job, login_notice)[0] is True

    same_title_org = ScoutItem(
        type="job",
        title="Acme Nepal",
        organization="Acme Nepal",
        source_url="https://merojob.com/acme-1",
        source_name="MeroJob",
        deadline_ad="2099-12-31",
    )
    plain_written = WriterSeoOutput(
        summary_en="Role overview with enough text.\n## Key Responsibilities\n- Duty 1 with details " + ("x" * 160),
    )
    ok_eq, reason_eq = verify_draft_quality(same_title_org, plain_written)
    assert ok_eq is False and "equals company" in reason_eq.lower()

    for bad_token in ("### Heading", "Related Jobs below", "Accept Cookie"):
        noisy = WriterSeoOutput(
            summary_en=f"Good overview with full details.\n\n## Key Responsibilities\n- First duty {bad_token} " + ("detail " * 30),
        )
        ok_n, reason_n = verify_draft_quality(good_job, noisy)
        assert ok_n is False, f"Expected rejection for {bad_token}"
        assert "forbidden token" in reason_n.lower()


def test_fee_commission_filter_and_no_deadline_red_confidence():
    for bad_phrase in (
        "Applicants must pay a joining fee of NPR 1500.",
        "Annual membership fee is required before onboarding.",
        "This is a commission-only sales role with no fixed salary.",
    ):
        item = ScoutItem(
            type="job",
            title="Field Marketing Executive",
            organization="Test Agency",
            source_url="https://merojob.com/field-marketing-1",
            source_name="MeroJob",
            raw_text=bad_phrase,
            deadline_ad="2099-12-31",
        )
        res = verify_item(item, existing_hashes=set(), rejected_domains={}, skip_http_check=True)
        assert res.accepted is False and "scam filter" in res.reason.lower()

    no_dl = ScoutItem(
        type="job",
        title="Civil Engineer",
        organization="Himalayan Builders",
        source_url="https://merojob.com/civil-engineer-99",
        source_name="MeroJob",
        raw_text="Supervise road and bridge construction sites, prepare BOQ estimates, review AutoCAD drawings, and coordinate with municipal engineers in Kathmandu.",
        detail_fetched=True,
        deadline_ad="",
    )
    res_no_dl = verify_item(no_dl, existing_hashes=set(), rejected_domains={}, skip_http_check=True)
    assert res_no_dl.accepted is True
    assert res_no_dl.resolved_deadline_ad == ""
    assert res_no_dl.has_explicit_deadline is False
    assert res_no_dl.confidence_score == "red"


def test_gemini_rate_limit_retries_on_429_and_503(monkeypatch):
    import writer_seo

    monkeypatch.setenv("GEMINI_MIN_INTERVAL_SEC", "0")
    monkeypatch.setenv("GEMINI_RETRY_BASE_SEC", "0")
    writer_seo._LAST_GEMINI_CALL_AT = 0.0

    attempts = {"n": 0}

    def flaky():
        attempts["n"] += 1
        if attempts["n"] == 1:
            raise RuntimeError("429 RESOURCE_EXHAUSTED: retry in 5s")
        if attempts["n"] == 2:
            raise RuntimeError("503 UNAVAILABLE")
        return "ok"

    assert writer_seo.call_gemini_with_rate_limit(flaky, label="test") == "ok"
    assert attempts["n"] == 3


def test_bolpatra_tender_title_and_entity_required():
    from verifier import verify_draft_quality
    from writer_seo import TenderAiExtraction, format_tender_output

    url = "https://bolpatra.gov.np/projects/d94b9dac-8034-43fa-82b4-f012b570a13b"
    assert scout.pick_title(["Nepal e-GP · Public Procurement"], url) == ""
    assert scout.pick_title(
        ["Nepal e-GP · Public Procurement", "Nunthala Nursingha Mandir Road Upgrade"], url
    ) == "Nunthala Nursingha Mandir Road Upgrade"

    # Missing procuring entity -> rejected by quality gate
    bare_tender = ScoutItem(
        type="tender",
        title="Nunthala Nursingha Mandir Road Upgrade",
        organization="",
        source_url=url,
        source_name="Nepal e-GP / Bolpatra",
        raw_text="Nunthala Nursingha Mandir Road Upgrade bidding documents.",
        deadline_ad="",
    )
    bad_ai = TenderAiExtraction(
        tender_title="Nunthala Nursingha Mandir Road Upgrade",
        procuring_entity="",
        full_details="Bidding documents for Nunthala Nursingha Mandir Road Upgrade project.\n\n## Scope\n- Road upgrade works",
    )
    fmt_bad = format_tender_output(bad_ai, bare_tender, "")
    ok_bad, reason_bad = verify_draft_quality(bare_tender, fmt_bad)
    assert ok_bad is False and "procuring entity" in reason_bad.lower()

    # Real title + real procuring entity + closing date + notice number -> accepted
    good_raw = (
        "Project: Nunthala Nursingha Mandir Road Upgrade. Procuring Entity: Kathmandu Metropolitan City. "
        "IFB No: KMC-NCB-2083-14. Closing Date: 2030-12-20."
    )
    rich_tender = ScoutItem(
        type="tender",
        title="",
        organization="",
        source_url=url,
        source_name="Nepal e-GP / Bolpatra",
        raw_text=good_raw,
        deadline_ad="",
    )
    good_ai = TenderAiExtraction(
        tender_title="Nunthala Nursingha Mandir Road Upgrade",
        procuring_entity="Kathmandu Metropolitan City",
        closing_date_ad="2030-12-20",
        notice_number="KMC-NCB-2083-14",
        full_details=(
            "Kathmandu Metropolitan City invites bids for Nunthala Nursingha Mandir Road Upgrade.\n\n"
            "## Scope of Work\n- Road construction and drainage upgrade."
        ),
    )
    fmt_good = format_tender_output(good_ai, rich_tender, "")
    assert fmt_good.extracted_title == "Nunthala Nursingha Mandir Road Upgrade"
    assert fmt_good.extracted_company == "Kathmandu Metropolitan City"
    assert fmt_good.extracted_deadline_ad == "2030-12-20"
    assert fmt_good.extracted_notice_number == "KMC-NCB-2083-14"
    ok_good, reason_good = verify_draft_quality(rich_tender, fmt_good)
    assert ok_good is True, reason_good


def test_html_to_markdown_keeps_div_span_br_and_repeated_list_items():
    from bs4 import BeautifulSoup

    html = """<div class="job-detail">
      <h2>Vacancy Details</h2>
      <div>First div text with <span>inline span info</span><br/>Line after break</div>
      <ul>
        <li>Submit citizenship copy</li>
        <li>Submit citizenship copy</li>
      </ul>
      <div>नेपाली सूचना: दरखास्त फाराम बुझाउनुहोस्।</div>
    </div>"""
    soup = BeautifulSoup(html, "lxml")
    md = scout._html_to_markdown(soup.select_one(".job-detail"))
    assert "## Vacancy Details" in md
    assert "First div text with inline span info" in md
    assert "Line after break" in md
    assert md.count("- Submit citizenship copy") == 2
    assert "नेपाली सूचना: दरखास्त फाराम बुझाउनुहोस्।" in md


def test_fee_and_commission_filter_runs_on_ai_output():
    from verifier import verify_draft_quality
    from writer_seo import WriterSeoOutput

    job = ScoutItem(
        type="job",
        title="Real Estate Agent",
        organization="Reaek Nepal",
        source_url="https://www.jobsnepal.com/realtor-1",
        source_name="JobsNepal",
        deadline_ad="2099-12-31",
    )
    for text in (
        "Good overview.\n\n## Key Responsibilities\n- List properties\n- Connect buyers\n\n## Additional Information\n- Regular annual membership fee is Rs. 5,000",
        "Good overview.\n\n## Key Responsibilities\n- Promote listings\n- Close deals\n\n## Additional Information\n- Unlimited commission income with no basic salary",
    ):
        out = WriterSeoOutput(
            summary_en=text,
            overview="Good overview.",
            responsibilities=["List properties", "Connect buyers"],
            requirements=["Bachelor degree", "2 years sales"],
        )
        ok, reason = verify_draft_quality(job, out)
        assert ok is False and "fee/commission" in reason.lower()


def test_employer_taken_from_job_header_not_sidebar_links():
    html = """<html><body>
      <aside class="sidebar">
        <a href="/organization/agriculture-sector-development-programme-asdp">Agriculture Sector Development Programme Asdp</a>
      </aside>
      <main class="job-detail">
        <div class="job-header">
          <h1>Operations Agent</h1>
          <a href="/organization/kantipur-management-private-limited">Kantipur Management Private Limited</a>
        </div>
        <p>Lead daily call center operations and supervise team KPIs in Kathmandu. Apply before 2099-12-30.</p>
      </main>
    </body></html>"""

    class FakeFetcher:
        def get(self, url, render=False):
            return 200, html, None

    detail = scout._extract_detail_page(
        FakeFetcher(),
        "https://kantipurjob.com/job/detail/operations-agent",
        "",
        detail_selector=".job-detail, main",
    )
    assert detail.get("organization") == "Kantipur Management Private Limited"


def test_experience_level_uses_title_and_years_only():
    from config import normalize_experience_level

    # Title 'Officer, Communications...' must NOT become Executive even if page mentions Executive Director
    assert normalize_experience_level("", "Officer, Communications, Documentation and Public Relations", "") == "Mid Level"
    assert normalize_experience_level("", "Officer, Communications", "5+ years") == "Senior Level"
    assert normalize_experience_level("", "Chief Executive Officer (CEO)", "") == "Executive"
    assert normalize_experience_level("", "Account Executive", "2 years") == "Mid Level"
    assert normalize_experience_level("", "Junior Developer", "0-1 year") == "Entry Level"


def test_rojgarisanjal_is_disabled_in_sources_yaml():
    import yaml
    from config import AGENTS_DIR

    cfg = yaml.safe_load(open(AGENTS_DIR / "sources.yaml", encoding="utf-8"))
    rs = next(s for s in cfg["sources"] if s["id"] == "rojgarisanjal")
    assert rs["enabled"] is False


def test_extract_posted_date_labels_bs_relative_and_ignores_deadline():
    from datetime import date
    from dateparse import extract_posted_date

    ref = date(2026, 12, 11)
    assert extract_posted_date("Posted on: Dec 10, 2026 | Apply before: Dec 25, 2026", today=ref)[0] == "2026-12-10"
    assert extract_posted_date("Published: 2026-12-11", today=ref)[0] == "2026-12-11"
    assert extract_posted_date("Published 3 hours ago in Kathmandu", today=ref)[0] == "2026-12-11"
    assert extract_posted_date("Posted today", today=ref)[0] == "2026-12-11"
    assert extract_posted_date("Posted yesterday", today=ref)[0] == "2026-12-10"
    assert extract_posted_date("Posted 4 days ago", today=ref)[0] == "2026-12-07"
    # Nepali BS label (2083-08-25 BS -> Dec 2026 AD)
    bs_ad, _ = extract_posted_date("प्रकाशित मिति: २०८३-०८-२५ | दरखास्त अन्तिम मिति: २०८३-०९-१०", today=ref)
    assert bs_ad is not None and bs_ad.startswith("2026-12-")
    # Must NOT confuse a deadline with a posting date
    assert extract_posted_date("Apply before: 2026-12-25. Closing date: Dec 30, 2026.", today=ref)[0] == ""


def test_age_filter_skips_old_without_consuming_quota_and_marks_nodate_yellow(monkeypatch):
    from datetime import date, timedelta
    from verifier import verify_item

    today = date(2026, 12, 11)
    monkeypatch.setattr(scout, "today_nepal_ad", lambda: today)
    monkeypatch.setenv("MAX_POSTING_AGE_DAYS", "1")
    monkeypatch.setenv("AGENT_REQUEST_DELAY_SEC", "0")

    old_date = (today - timedelta(days=5)).isoformat()
    fresh_date = (today - timedelta(days=1)).isoformat()

    listing_html = """<html><body><main>
      <a href="https://examplejobs.np/job/old-role-1">Old Accountant Role</a>
      <a href="https://examplejobs.np/job/fresh-role-2">Fresh Accountant Role</a>
      <a href="https://examplejobs.np/job/nodate-role-3">Office Operations Officer</a>
    </main></body></html>"""

    body_pad = (
        "<h2>Job Description</h2>"
        "<p>Manage financial ledgers, monthly VAT and TDS filings, bank reconciliations, and audit preparation in Kathmandu.</p>"
        "<h2>Requirements</h2>"
        "<ul><li>Bachelor degree in Management (BBS/BBA)</li><li>2+ years accounting experience in Nepal</li></ul>"
        "<p>Apply before 2026-12-28.</p>"
    )

    pages = {
        "https://examplejobs.np/jobs": listing_html,
        "https://examplejobs.np/job/old-role-1": f"""<html><head>
          <script type="application/ld+json">{{"@type":"JobPosting","title":"Old Accountant","datePosted":"{old_date}","validThrough":"2026-12-28","hiringOrganization":{{"name":"Himalayan Bank"}}}}</script>
        </head><body><main><h1>Old Accountant</h1>{body_pad}</main></body></html>""",
        "https://examplejobs.np/job/fresh-role-2": f"""<html><head>
          <script type="application/ld+json">{{"@type":"JobPosting","title":"Fresh Accountant","datePosted":"{fresh_date}","validThrough":"2026-12-28","hiringOrganization":{{"name":"Nabil Bank"}}}}</script>
        </head><body><main><h1>Fresh Accountant</h1>{body_pad}</main></body></html>""",
        "https://examplejobs.np/job/nodate-role-3": f"""<html><body><main>
          <h1>Office Officer</h1>
          <a href="/company/everest-group">Everest Group Pvt Ltd</a>
          {body_pad}
        </main></body></html>""",
    }

    class FakeFetcher:
        def __init__(self, timeout=10.0):
            pass

        def get(self, url, render=False):
            return (200, pages[url], None) if url in pages else (404, "", "HTTP 404")

        def close(self):
            pass

    src_cfg = {
        "id": "examplejobs",
        "name": "ExampleJobs",
        "tier": 2,
        "type": "job",
        "url": "https://examplejobs.np/jobs",
        "url_include_patterns": ["/job/"],
        "listing_selector": "main",
        "detail_selector": "main",
        "trusted": True,
        "enabled": True,
    }
    monkeypatch.setattr(scout, "_ResilientFetcher", FakeFetcher)
    monkeypatch.setattr(
        scout,
        "load_sources_config",
        lambda path=scout.SOURCES_PATH: {"sources": [src_cfg], "blog_topics": [], "blog_discovery_sources": []},
    )

    items, stats = scout.run_scout(per_source_limit=2, blog_limit=0, allow_offline_fallback=False)
    urls = [i.source_url for i in items]
    # Old role was skipped BEFORE Gemini and did NOT consume quota -> both fresh and nodate kept
    assert "https://examplejobs.np/job/old-role-1" not in urls
    assert "https://examplejobs.np/job/fresh-role-2" in urls
    assert "https://examplejobs.np/job/nodate-role-3" in urls
    assert len(stats) == 1
    assert stats[0].skipped_old == 1
    assert stats[0].no_posted_date == 1

    # Verify no-date item gets confidence 'yellow' and the exact note
    nodate_item = next(i for i in items if i.source_url == "https://examplejobs.np/job/nodate-role-3")
    nodate_item.deadline_ad = "2026-12-28"
    ver = verify_item(nodate_item, existing_hashes=set(), rejected_domains={}, skip_http_check=True)
    assert ver.accepted is True
    assert ver.confidence_score == "yellow"
    assert "Posting date not shown, check the source" in ver.confidence_notes

    # Blogs must NOT be rejected by MAX_POSTING_AGE_DAYS
    blog_item = ScoutItem(
        type="blog",
        title="How to Prepare for Lok Sewa Kharidar Exam",
        organization="JobsGhar Editorial",
        source_url="https://jobsghar.com/blog/lok-sewa-kharidar",
        source_name="JobsGhar Editorial",
        posted_at="2020-01-01",
        fetched_sources=[
            {
                "url": "https://psc.gov.np/syllabus",
                "title": "PSC Syllabus",
                "fetched_at": "2026-12-11",
                "text": "Official Kharidar syllabus and exam structure.",
            }
        ],
    )
    ver_blog = verify_item(blog_item, existing_hashes=set(), rejected_domains={}, skip_http_check=True)
    assert ver_blog.accepted is True


def test_optional_job_fields_extraction_and_no_gender_inference():
    from writer_seo import JobAiExtraction, format_job_output

    # 1. Explicit fields stated on page
    item_explicit = ScoutItem(
        type="job",
        title="Branch Operations Officer",
        organization="Nabil Bank Limited",
        source_url="https://merojob.com/branch-ops",
        source_name="MeroJob",
        raw_text=(
            "Nabil Bank Limited is hiring 3 Branch Operations Officers. "
            "Female candidates are encouraged to apply. Minimum 3–5 years of banking experience required."
        ),
    )
    ai_explicit = JobAiExtraction(
        job_title="Branch Operations Officer",
        company_name="Nabil Bank Limited",
        category="Banking & Finance",
        vacancy_count="3 positions",
        gender="Female candidates encouraged",
        experience_years="3–5 years",
        full_details="Nabil Bank Limited is hiring.\n\n## Key Responsibilities\n- Manage branch operations.\n- Coordinate customer service.",
    )
    out_explicit = format_job_output(ai_explicit, item_explicit, "2099-12-30")
    assert out_explicit.extracted_vacancy_count == "3"
    assert out_explicit.extracted_gender == "Female candidates encouraged"
    assert out_explicit.extracted_experience_years == "3–5 years"

    # 2. Gender NOT mentioned on page -> must stay empty even if AI tries to infer from title 'Staff Nurse'
    item_no_gender = ScoutItem(
        type="job",
        title="Staff Nurse",
        organization="Grande International Hospital",
        source_url="https://merojob.com/staff-nurse",
        source_name="MeroJob",
        raw_text="Grande International Hospital invites applications for Staff Nurse. PCL Nursing required.",
    )
    ai_guessed = JobAiExtraction(
        job_title="Staff Nurse",
        company_name="Grande International Hospital",
        category="Healthcare",
        vacancy_count="",
        gender="Female only",  # hallucinated from title
        experience_years="",
        full_details="Grande International Hospital is hiring a Staff Nurse.\n\n## Requirements\n- PCL Nursing\n- NMC registration",
    )
    out_no_gender = format_job_output(ai_guessed, item_no_gender, "2099-12-30")
    assert out_no_gender.extracted_vacancy_count == ""
    assert out_no_gender.extracted_gender == ""
    assert out_no_gender.extracted_experience_years == ""


def test_blog_topics_balanced_across_categories():
    from config import BLOG_CATEGORIES

    candidates = [
        {"title": "Resume Guide 1", "category": "CV & Cover Letter", "keywords": []},
        {"title": "Resume Guide 2", "category": "CV & Cover Letter", "keywords": []},
        {"title": "Safety Guide", "category": "Job Search Safety", "keywords": []},
        {"title": "Tender Bidding Guide", "category": "Tenders & e-GP", "keywords": []},
        {"title": "Interview Guide", "category": "Interview Tips", "keywords": []},
        {"title": "Career Advice Guide", "category": "Career Advice", "keywords": []},
    ]
    # Pretend CV & Cover Letter and Career Advice already have many posts, while others have 0
    existing_counts = {
        "CV & Cover Letter": 10,
        "Career Advice": 8,
        "Interview Tips": 0,
        "Job Search Safety": 0,
        "Tenders & e-GP": 0,
    }
    picked = scout._select_balanced_blog_topics(candidates, max_items=3, category_counts=existing_counts)
    picked_cats = {p["category"] for p in picked}
    assert picked_cats == {"Interview Tips", "Job Search Safety", "Tenders & e-GP"}
    assert all(c in BLOG_CATEGORIES for c in picked_cats)


def test_bs_closing_date_2083_05_07_converted_to_ad_and_skipped_as_expired(monkeypatch):
    from datetime import date
    from dateparse import normalize_ad_or_bs_date
    import run_pipeline
    from verifier import verify_item
    from writer_seo import TenderAiExtraction, format_tender_output

    # 1. Direct helper: 2083-05-07 BS -> 2026-08-23 AD, original kept in bs slot
    ad, bs = normalize_ad_or_bs_date("2083-05-07")
    assert ad == "2026-08-23"
    assert bs == "2083-05-07"

    # 2. format_tender_output converts Gemini BS closing_date_ad to AD and extracts project_location
    tender = ScoutItem(
        type="tender",
        source_id="bolpatra-egp",
        title="Road Upgrading Project",
        organization="Pokhara Metropolitan City",
        location="Kathmandu",
        source_url="https://bolpatra.gov.np/projects/999",
        source_name="Nepal e-GP / Bolpatra",
        source_trusted=True,
        raw_text=(
            "Pokhara Metropolitan City invites bids for Road Upgrading Project in Pokhara, Kaski. "
            "Bid submission closing date: 2083-05-07."
        ),
    )
    ai_tender = TenderAiExtraction(
        tender_title="Road Upgrading Project",
        procuring_entity="Pokhara Metropolitan City",
        project_location="Pokhara",
        closing_date_ad="2083-05-07",
        notice_number="",
        full_details=(
            "Pokhara Metropolitan City invites sealed bids for Road Upgrading Project in Pokhara.\n\n"
            "## Scope of Work\n- Asphalt surfacing and drainage works.\n- Closing date: 2083-05-07 BS."
        ),
    )
    out = format_tender_output(ai_tender, tender, "")
    assert out.extracted_deadline_ad == "2026-08-23"
    assert out.extracted_deadline_bs == "2083-05-07"
    assert out.extracted_location == "Kaski"

    # 3. verifier rejects BS deadline_ad if already expired
    tender_with_bs = tender.model_copy(update={"deadline_ad": "2083-05-07"})
    monkeypatch.setattr("verifier.today_nepal_ad", lambda: date(2026, 12, 11))
    ver = verify_item(tender_with_bs, existing_hashes=set(), rejected_domains={}, skip_http_check=True)
    assert ver.accepted is False
    assert "Expired deadline (2026-08-23)" in ver.reason

    # 4. run_pipeline re-checks expiry AFTER Gemini returns 2083-05-07 and skips the tender
    monkeypatch.setattr(run_pipeline, "today_nepal_ad", lambda: date(2026, 12, 11))
    monkeypatch.setattr(run_pipeline, "run_scout", lambda **kw: ([tender], []))
    monkeypatch.setattr(run_pipeline, "generate_writer_seo", lambda item, dl: (out, None))
    staged = run_pipeline.run_pipeline(mode="test", dry_run=True, offline=True)
    assert staged == []


def test_bolpatra_posting_date_ignores_updated_and_adds_posted_on_note(monkeypatch):
    from datetime import date
    from dateparse import extract_posted_date
    from verifier import verify_item

    ref = date(2026, 12, 11)
    # Footer 'Last updated' or 'Bid Opening Date' or bare 'just now' must NOT fake a posting date
    assert extract_posted_date("Last updated: 2026-12-11 | Bid Opening Date: 2026-12-11 | Synced just now", today=ref)[0] == ""
    # Real notice publication date IS extracted
    assert extract_posted_date("Date of Publication: 2026-12-10 | Bid Closing Date: 2026-12-28", today=ref)[0] == "2026-12-10"

    # Trusted fresh item gets 'Posted on YYYY-MM-DD' note AND stays green
    monkeypatch.setattr("verifier.today_nepal_ad", lambda: ref)
    monkeypatch.setenv("MAX_POSTING_AGE_DAYS", "1")
    fresh_tender = ScoutItem(
        type="tender",
        source_id="bolpatra-egp",
        title="Bridge Construction Notice",
        organization="Department of Roads",
        location="Pokhara",
        source_url="https://bolpatra.gov.np/projects/1234",
        source_name="Nepal e-GP / Bolpatra",
        source_trusted=True,
        posted_at="2026-12-10",
        deadline_ad="2026-12-28",
        raw_text="Published: 2026-12-10. Department of Roads invites bids for bridge construction in Pokhara.",
    )
    ver = verify_item(fresh_tender, existing_hashes=set(), rejected_domains={}, skip_http_check=True)
    assert ver.accepted is True
    assert ver.confidence_score == "green"
    assert "Posted on 2026-12-10" in ver.confidence_notes


def test_only_scam_unverified_rejections_count_toward_domain_red_flag(monkeypatch):
    import verifier

    class FakeDb:
        def list_documents(self, collection: str):
            if collection == "source_quality_log":
                return [
                    ("sq1", {"domain": "merojob.com", "reason": "Duplicate"}),
                    ("sq2", {"domain": "merojob.com", "reason": "Low Quality"}),
                    ("sq3", {"domain": "merojob.com", "reason": "Expired"}),
                    ("sq4", {"domain": "merojob.com", "reason": "Scam / Unverified"}),
                    ("sq5", {"domain": "shady.np", "reason": "Scam / Unverified"}),
                    ("sq6", {"domain": "shady.np", "reason": "Scam / Unverified"}),
                    ("sq7", {"domain": "shady.np", "reason": "Scam / Unverified"}),
                ]
            return []

    monkeypatch.setattr(verifier, "get_firestore_client", lambda: FakeDb())
    state = verifier.load_existing_state(dry_run=False)
    assert state.rejected_domains.get("merojob.com") == 1
    assert state.rejected_domains.get("shady.np") == 3


def _make_valid_blog_body(extra_words: int = 1220) -> str:
    filler = " ".join(["practical"] * extra_words)
    return (
        "This guide is for private-sector employees in Nepal who want to understand SSF benefits.\n\n"
        "## Key Points\n"
        "- Register through your employer portal.\n"
        "- Verify OPD and IPD coverage limits.\n"
        "- Keep hospital bills and prescriptions.\n"
        "- Submit claims online through the contributor portal.\n\n"
        "## Step-by-Step Process\n"
        "### Step 1: Check Your Contribution Record\n"
        f"{filler}\n\n"
        "## Example: Claiming Medical Coverage in Kathmandu\n"
        "For example, Sita Gurung works at an IT firm in Lalitpur and verifies her contribution statement before claiming.\n\n"
        "## Common Mistakes and How to Avoid Them\n"
        "- Forgetting to update KYC bank details before filing a claim.\n\n"
        "## Checklist\n"
        "- Confirm SSID login works.\n"
        "- Verify KYC status.\n\n"
        "## Frequently Asked Questions\n"
        "### Who can apply for SSF medical benefits?\n"
        "Active contributors who meet the contribution rules on the official notice.\n\n"
        "## Next Step\n"
        "Ready to explore verified roles? [Browse Verified Jobs in Nepal on JobsGhar](/jobs).\n\n"
        "## Sources\n"
        "- [Social Security Fund Scheme Limits](https://ssf.gov.np/pages/scheme-1-limits)\n"
        "Information checked on 2026-12-11\n"
    )


def test_blog_figure_check_against_fetched_sources():
    from writer_seo import check_blog_figures_against_sources

    sources = [
        {
            "url": "https://ssf.gov.np/pages/scheme-1-limits",
            "title": "SSF Limits",
            "fetched_on": "2026-12-11",
            "text": "OPD अधिकतम रु. २५००० मध्ये ८०% रकम र IPD अधिकतम रु. १०००००। प्रसुती बिदा ६० दिन र ३८ दिन।",
        }
    ]
    body = (
        "Under SSF, OPD coverage is up to Rs. 25,000 at 80% reimbursement, and maternity leave covers 60 days.\n"
        "An unverified claim of Rs. 99,500 or 42% bonus or Section 99 must be flagged.\n"
        "Also most successful candidates prepare for forty-five days and save thirty percent.\n\n"
        "## Sources\n"
        "- [SSF](https://ssf.gov.np/pages/scheme-1-limits)\n"
        "Information checked on 2026-12-11\n"
    )
    flagged = check_blog_figures_against_sources(body, sources)
    joined = " | ".join(flagged)
    # Present in Nepali source text -> NOT flagged
    assert "25,000" not in joined
    assert "80%" not in joined
    assert "60 days" not in joined
    # Not in source text -> FLAGGED (numeric, word-numbers, and unsupported claims)
    assert any("99,500" in f for f in flagged)
    assert any("42%" in f for f in flagged)
    assert any("Section 99" in f for f in flagged)
    assert any("forty-five days" in f.lower() for f in flagged)
    assert any("thirty percent" in f.lower() for f in flagged)
    assert any("most successful candidates" in f.lower() for f in flagged)


def test_blog_word_count_section_gate_and_retry_once(monkeypatch):
    import run_pipeline
    from verifier import verify_blog_draft_quality
    from writer_seo import WriterSeoOutput

    # Under 1,200 words (even 1,000 words) must be rejected
    short_ok, short_reason = verify_blog_draft_quality(_make_valid_blog_body(extra_words=950))
    assert short_ok is False and "1200 words" in short_reason

    table_body = _make_valid_blog_body(extra_words=1250) + "\n| Col A | Col B |\n| --- | --- |\n| 1 | 2 |\n"
    table_ok, table_reason = verify_blog_draft_quality(table_body)
    assert table_ok is False and "table" in table_reason.lower()

    full_body = _make_valid_blog_body(extra_words=1250)
    full_ok, full_reason = verify_blog_draft_quality(full_body)
    assert full_ok is True, full_reason

    # Study plan topics require week-by-week and paper/subject breakdown
    sp_fail, sp_reason = verify_blog_draft_quality(full_body, topic="Lok Sewa 90-Day Study Plan")
    assert sp_fail is False and "week-by-week" in sp_reason.lower()
    sp_body = full_body + "\n### Week 1: Paper 1 General Awareness\n### Week 2: Paper 2 Governance Subject\n"
    sp_ok, sp_ok_reason = verify_blog_draft_quality(sp_body, topic="Lok Sewa 90-Day Study Plan")
    assert sp_ok is True, sp_ok_reason

    # Test retry-once in run_pipeline: 1st call returns short draft, 2nd call returns valid >= 1200-word draft
    blog_item = ScoutItem(
        type="blog",
        source_id="merojob-blog",
        title="Social Security Fund Benefits Guide for Nepal Employees",
        organization="JobsGhar Editorial",
        location="Nepal",
        category="Career Advice",
        source_url="https://ssf.gov.np/pages/scheme-1-limits",
        source_name="JobsGhar Editorial Scout",
        source_trusted=True,
        blog_reader="private-sector employee",
        fetched_sources=[
            {"url": "https://ssf.gov.np/pages/scheme-1-limits", "title": "SSF", "text": "OPD 25000 80%", "fetched_on": "2026-12-11"}
        ],
    )
    calls: list[str] = []

    def fake_writer(item, dl, retry_feedback=""):
        calls.append(retry_feedback)
        body = _make_valid_blog_body(extra_words=200) if len(calls) == 1 else full_body
        return WriterSeoOutput(summary_en=body, seo_title=item.title[:50], meta_description="Guide", slug="ssf-guide"), None

    monkeypatch.setenv("MAX_BLOGS_PER_DAY", "1")
    monkeypatch.setattr(run_pipeline, "run_scout", lambda **kw: ([blog_item], []))
    monkeypatch.setattr(run_pipeline, "generate_writer_seo", fake_writer)
    staged = run_pipeline.run_pipeline(mode="test", dry_run=True, offline=True)
    assert len(calls) == 2 and "1200 words" in calls[1]
    assert len(staged) == 1
    # AI blog drafts are NEVER green
    assert staged[0].confidence_score == "yellow"


def test_blog_unsourced_skipped_local_ref_used_first_and_daily_limit(monkeypatch, tmp_path):
    from datetime import date
    import run_pipeline
    import verifier
    from writer_seo import WriterSeoOutput

    # 1. No source fetched -> skipped as 'Needs source material'
    no_src_blog = ScoutItem(
        type="blog",
        source_id="merojob-blog",
        title="How to Write a Nepal CV Without Experience",
        organization="JobsGhar Editorial",
        location="Nepal",
        category="CV & Cover Letter",
        source_url="https://jobsghar.com/resume-builder",
        source_name="JobsGhar Editorial Scout",
        source_trusted=True,
        fetched_sources=[],
    )
    ver = verifier.verify_item(no_src_blog, existing_hashes=set(), rejected_domains={}, skip_http_check=True)
    assert ver.accepted is False
    assert ver.reason == "Needs source material"

    # 2. Local reference file agents/references/<topic-slug>.md is loaded FIRST
    ref_file = tmp_path / "lok-sewa-study-plan.md"
    ref_file.write_text(
        "Source: https://psc.gov.np/syllabus/section-officer\n"
        "Title: Official PSC Section Officer Syllabus\n"
        "Checked: 2026-12-11\n\n"
        "Paper 1 covers Administrative Aptitude Test (100 marks). Paper 2 covers Governance Systems (100 marks). "
        "Paper 3 covers Contemporary Issues (100 marks). Candidates must pass each paper as per the official syllabus.",
        encoding="utf-8",
    )
    local_refs = scout.load_local_blog_reference("Lok Sewa Study Plan", topic_slug="lok-sewa-study-plan", references_dir=tmp_path)
    assert len(local_refs) == 1
    assert local_refs[0]["kind"] == "local"
    assert local_refs[0]["url"] == "https://psc.gov.np/syllabus/section-officer"
    assert "Administrative Aptitude Test" in local_refs[0]["text"]

    # 3. Daily limit MAX_BLOGS_PER_DAY=1: when 1 blog was already created today (Nepal time), count is 1
    today = date(2026, 12, 11)
    monkeypatch.setattr(verifier, "today_nepal_ad", lambda: today)

    class FakeDbWithTodayBlog:
        def list_documents(self, collection: str):
            if collection == "drafts":
                return [
                    ("b1", {"type": "blog", "status": "draft", "category": "Career Advice", "title": "Old Today Blog", "created_at": "2026-12-11T04:00:00Z"}),
                ]
            return []

    monkeypatch.setattr(verifier, "get_firestore_client", lambda: FakeDbWithTodayBlog())
    state = verifier.load_existing_state(dry_run=False)
    assert state.blogs_created_today == 1

    # Also verify run_pipeline enforces MAX_BLOGS_PER_DAY=1 even if scout returns 2 sourced blog items
    src_blog1 = no_src_blog.model_copy(update={"fetched_sources": local_refs})
    src_blog2 = src_blog1.model_copy(update={"title": "Second Sourced Blog Topic Same Day"})
    full_body = _make_valid_blog_body(extra_words=1250)
    monkeypatch.setenv("MAX_BLOGS_PER_DAY", "1")
    monkeypatch.setattr(run_pipeline, "run_scout", lambda **kw: ([src_blog1, src_blog2], []))
    monkeypatch.setattr(
        run_pipeline,
        "generate_writer_seo",
        lambda item, dl, retry_feedback="": (
            WriterSeoOutput(summary_en=full_body, seo_title=item.title[:50], meta_description="Guide", slug="guide"),
            None,
        ),
    )
    staged = run_pipeline.run_pipeline(mode="prod", dry_run=True, offline=True)
    assert len(staged) == 1
    assert staged[0].confidence_score == "yellow"


def test_sources_yaml_blog_topics_use_topic_specific_urls_only():
    from urllib.parse import urlparse
    import yaml
    from config import AGENTS_DIR, BLOG_CATEGORIES, normalize_blog_category

    cfg = yaml.safe_load(open(AGENTS_DIR / "sources.yaml", encoding="utf-8"))
    topics = cfg.get("blog_topics", [])
    assert len(topics) >= 40
    cats = set()
    sourced_count = 0
    for t in topics:
        assert t.get("reader"), f"Missing reader on {t.get('topic')}"
        refs = t.get("reference_urls") or []
        for r in refs:
            assert r.startswith("https://")
            # Must be a topic-specific page, never a bare homepage
            path = urlparse(r).path.strip("/")
            assert path != "", f"Bare homepage URL not allowed: {r}"
        if refs:
            sourced_count += 1
        cats.add(normalize_blog_category(t.get("category", "")))
    assert sourced_count >= 7
    assert cats == set(BLOG_CATEGORIES)


def test_skilled_and_field_category_classification():
    from config import JOB_CATEGORIES, normalize_job_category

    assert len(JOB_CATEGORIES) == 11
    assert JOB_CATEGORIES[-2] == "Skilled & Field"
    assert JOB_CATEGORIES[-1] == "Other"

    # English & Nepali Skilled & Field roles
    for title in [
        "Light Vehicle Driver",
        "Delivery Rider",
        "Security Guard",
        "Cook and Kitchen Helper",
        "Waiter",
        "Office Cleaner",
        "Electrician",
        "Plumber",
        "Auto Mechanic",
        "Carpenter",
        "Mason",
        "Welder",
        "Tailor",
        "Factory Machine Operator",
        "Warehouse Helper",
        "Office Peon",
        "ड्राइभर आवश्यकता",
        "सुरक्षा गार्ड",
        "कुक तथा भान्सा सहायक",
        "इलेक्ट्रिसियन",
        "प्लम्बर",
    ]:
        assert normalize_job_category("", title) == "Skilled & Field", title

    # Office roles must keep their existing categories
    assert normalize_job_category("", "IT Support Officer") == "IT"
    assert normalize_job_category("", "Senior Accounts Officer") == "Banking & Finance"
    assert normalize_job_category("", "Civil Engineer") == "Engineering"


def test_contact_phone_extraction_requires_printed_digits():
    from config import sanitize_contact_phone
    from writer_seo import JobAiExtraction, format_job_output

    assert sanitize_contact_phone("9801234567") == "9801234567"
    assert sanitize_contact_phone("+977 984-1234567") == "+977 984-1234567"
    assert sanitize_contact_phone("123") == ""
    assert sanitize_contact_phone("call@company.com") == ""

    item = ScoutItem(
        type="job",
        title="Light Vehicle Driver",
        organization="Everest Logistics",
        location="Kathmandu",
        source_url="https://example.com/driver",
        source_name="Example",
        raw_text="Need a Light Vehicle Driver at Everest Logistics in Kathmandu. Call 9801234567 between 9 AM and 5 PM.",
        deadline_ad="2099-12-30",
    )
    ai_printed = JobAiExtraction(
        job_title="Light Vehicle Driver",
        company_name="Everest Logistics",
        category="Skilled & Field",
        full_details="## Overview\nNeed a Light Vehicle Driver.\n- Call 9801234567.",
        contact_phone="9801234567",
    )
    out_printed = format_job_output(ai_printed, item, "2099-12-30")
    assert out_printed.extracted_contact_phone == "9801234567"

    # Hallucinated phone not on page must be dropped
    ai_guessed = JobAiExtraction(
        job_title="Light Vehicle Driver",
        company_name="Everest Logistics",
        category="Skilled & Field",
        full_details="## Overview\nNeed a Light Vehicle Driver.",
        contact_phone="9899999999",
    )
    out_guessed = format_job_output(ai_guessed, item, "2099-12-30")
    assert out_guessed.extracted_contact_phone == ""


def test_round1_necojobs_sitemap_kantipur_title_rolling_nexus_and_first_seen(monkeypatch):
    import scout
    from config import ScoutItem

    # 1. Sitemap-first newest lastmod ordering (NecoJobs)
    sm_xml = """<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://www.necojobs.com.np/job/older-role-1</loc><lastmod>2026-12-01T10:00:00Z</lastmod></url>
  <url><loc>https://www.necojobs.com.np/job/newest-role-2</loc><lastmod>2026-12-12T04:00:00Z</lastmod></url>
</urlset>"""

    class FakeFetcher:
        def get(self, url, render=False):
            if url.endswith("sitemap.xml"):
                return 200, sm_xml, None
            return 404, "", "HTTP 404"

    neco_src = {
        "id": "necojobs",
        "name": "NecoJobs",
        "url": "https://www.necojobs.com.np/",
        "discover": "sitemap",
        "sitemap_url": "https://www.necojobs.com.np/sitemap.xml",
        "url_include_patterns": ["/job/"],
    }
    cands, stat = scout._discover_source_candidates(FakeFetcher(), neco_src, per_source_limit=2)
    assert stat.discovery_method == "sitemap"
    assert [u for u, _, _ in cands] == [
        "https://www.necojobs.com.np/job/newest-role-2",
        "https://www.necojobs.com.np/job/older-role-1",
    ]

    # 2. Rolling Nexus tiny .job-detail widget falls back to <main> and passes looks_like_listing
    rn_html = """<html><body>
      <div class="job-detail">Apply Now</div>
      <main>
        <h1>Staff Nurse</h1>
        <a href="/company/gorkha-hospital">Province Hospital Gorkha</a>
        <p>Qualifications: PCL Nursing with valid council registration. Deadline: 2099-12-30.</p>
        <p>Responsibilities: Provide patient care, ward management, and clinical documentation.</p>
      </main>
    </body></html>"""

    class RnFetcher:
        def get(self, url, render=False):
            return 200, rn_html, None

    detail_rn = scout._extract_detail_page(
        RnFetcher(),
        "https://rollingnexus.com/jobs/Province-Hospital-Gorkha/Staff-Nurse-6084",
        "",
        detail_selector="main, article, .vacancy-detail, .job-detail, .job-description",
    )
    assert scout.looks_like_listing(detail_rn["raw_text"]) is True
    assert "Staff Nurse" in detail_rn["title_candidates"]

    # 3. Kantipur Job ignores "about company" / "Image" and extracts contact_phone
    kj_html = """<html><head>
      <meta property="og:title" content="Senior Operations Officer" />
    </head><body><main>
      <h1>about company</h1>
      <div class="employer-name">Image</div>
      <div class="company-name">Everest Logistics Pvt Ltd</div>
      <h2 class="job-title">Senior Operations Officer</h2>
      <p>Requirements: Bachelor degree and 2 years experience. Deadline: 2099-12-30. Call 9801234567.</p>
    </main></body></html>"""

    class KjFetcher:
        def get(self, url, render=False):
            return 200, kj_html, None

    detail_kj = scout._extract_detail_page(KjFetcher(), "https://kantipurjob.com/job/ops-1", "")
    assert detail_kj["title"] == "Senior Operations Officer"
    assert detail_kj["organization"] == "Everest Logistics Pvt Ltd"
    assert detail_kj["contact_phone"] == "9801234567"








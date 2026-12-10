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
    )
    res = verify_item(blog, existing_hashes=set(), rejected_domains={}, skip_http_check=True)
    assert res.accepted is True
    assert res.resolved_deadline_ad == ""
    assert res.confidence_score == "green"


def test_run_pipeline_stages_blogs_as_draft_without_social_cards(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("ENABLE_SOCIAL_CARDS", raising=False)
    from run_pipeline import run_pipeline

    drafts = run_pipeline(mode="test", dry_run=True, offline=True)
    blogs = [d for d in drafts if d.type == "blog"]
    assert len(blogs) >= 1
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


def test_firestore_rest_client_sign_in_refresh_and_upsert(monkeypatch):
    requests_made: list[tuple[str, str, dict | None]] = []

    class FakeResp:
        def __init__(self, status_code: int, payload: dict):
            self.status_code = status_code
            self._payload = payload
            self.text = str(payload)

        def json(self):
            return self._payload

    class FakeHttp:
        def __init__(self, timeout=20.0):
            pass

        def post(self, url, json=None, data=None, headers=None):
            requests_made.append(("POST", url, json or data))
            if "signInWithPassword" in url:
                return FakeResp(200, {"idToken": "tok-1", "refreshToken": "ref-1"})
            if "securetoken.googleapis.com" in url:
                return FakeResp(200, {"id_token": "tok-2", "refresh_token": "ref-2"})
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
    assert client._id_token == "tok-1"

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
        def __init__(self, timeout=20.0):
            pass

        def post(self, url, json=None, data=None, headers=None):
            if "signInWithPassword" in url:
                return FakeResp(200, "ok", {"idToken": "tok-1", "refreshToken": "ref-1"})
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


def test_normalizers_skills_and_job_quality_gate():
    from config import (
        extract_dictionary_skills,
        normalize_job_category,
        normalize_nepal_location,
    )
    from verifier import verify_draft_quality
    from writer_seo import WriterSeoOutput, _deterministic_fallback

    assert normalize_nepal_location("Narayangarh, Chitwan") == "Chitwan"
    assert normalize_nepal_location("Pokhara") == "Kaski"
    assert normalize_job_category("Other", "Senior React & Node.js Developer") == "IT"
    assert normalize_job_category("Other", "Accounts Officer with Tally and VAT") == "Banking & Finance"
    skills = extract_dictionary_skills("Must know Tally Prime, VAT, TDS, and MS Excel.")
    assert "Tally" in skills and "VAT" in skills and "TDS" in skills and "MS Excel" in skills

    stub_job = ScoutItem(
        type="job",
        title="Short Stub",
        organization="Demo Co",
        source_url="https://merojob.com/stub-1",
        source_name="MeroJob",
        raw_text="Too short.",
        detail_fetched=True,
        deadline_ad="2099-12-31",
    )
    ver = verify_item(stub_job, existing_hashes=set(), rejected_domains={}, skip_http_check=True)
    assert not ver.accepted and "Stub job page" in ver.reason

    good_job = ScoutItem(
        type="job",
        title="Accounts Officer",
        organization="Himalayan Finance Ltd.",
        location="Chitwan",
        category="Banking & Finance",
        source_url="https://merojob.com/accounts-officer-55",
        source_name="MeroJob",
        raw_text="### Key Responsibilities\n- Manage daily VAT and TDS filings using Tally Prime and MS Excel.\n- Prepare monthly financial statements and bank reconciliation reports for audit.",
        detail_fetched=True,
        deadline_ad="2099-12-31",
    )
    written = _deterministic_fallback(good_job, "2099-12-31")
    ok, reason = verify_draft_quality(good_job, written)
    assert ok is True, reason
    assert "### Overview" in written.summary_en
    assert "### Key Responsibilities" in written.summary_en
    assert "### Required Qualifications & Skills" in written.summary_en

    bad_written = WriterSeoOutput(
        summary_en="No headings short text",
        summary_np="नेपाली",
        requirements=[],
        requirements_text="",
        about_company="",
        how_to_apply="",
        seo_title="Test",
        meta_description="Test description",
        slug="test",
        keywords=["Test"],
        social_caption_fb="",
        social_caption_tg="",
    )
    ok2, reason2 = verify_draft_quality(good_job, bad_written)
    assert ok2 is False and reason2



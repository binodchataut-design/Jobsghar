"""Regression tests built from the first live GitHub run (newsroom-report, 2026-12-10)."""
import functools
import http.server
import re
import threading

import pytest
import yaml
from bs4 import BeautifulSoup

import scout
from config import AGENTS_DIR
from scout import (
    _discover_source_candidates,
    _org_from_links,
    _org_from_text,
    _ResilientFetcher,
    classify_type,
    pick_title,
)


# ---------------------------------------------------------------- titles seen in the report
def test_generic_h1_is_replaced_by_url_slug_title():
    url = "https://kantipurjob.com/job/detail/operations-agent"
    assert pick_title(["about company", "Log In"], url) == "Operations Agent"
    url2 = "https://rojgarisanjal.com/job/detail/outbound-tour-officer-2106"
    assert pick_title(["Job Sewa — The Easiest Way to Get Your New Job"], url2) == "Outbound Tour Officer"


def test_good_titles_are_kept():
    assert pick_title(["Accounts Executive - Narayangarh, Chitwan"], "https://merojob.com/account-executive-111") \
        == "Accounts Executive - Narayangarh, Chitwan"
    assert pick_title(["Counter Teller"], "https://merorojgari.com/job/bp-eye-foundation-kathmandu-full-time-counter-teller/") \
        == "Counter Teller"


def test_nepali_title_is_kept_even_though_slug_is_latin():
    assert pick_title(["बोलपत्र आहवान"], "https://www.jobsnepal.com/blpatara-aahavana-145373") == "बोलपत्र आहवान"


# ---------------------------------------------------------------- tenders listed on job portals
@pytest.mark.parametrize("title", [
    "INVITATION FOR SEALED QUOTATION", "Call for Research Proposals", "बोलपत्र आहवान",
    "Request for Proposal (RFP) for AI based CAD software", "Terms of Reference (ToR) for Social Audit",
    "Call for Expressions of Interest (EOI)",
])
def test_tender_titles_become_tenders(title):
    assert classify_type(title, "job") == "tender"


@pytest.mark.parametrize("title", ["Procurement Officer", "Bid Manager", "Senior Accountant", "Staff Nurse"])
def test_real_jobs_stay_jobs(title):
    assert classify_type(title, "job") == "job"


# ---------------------------------------------------------------- employer names
def test_employer_from_organization_link_and_login_is_ignored():
    html = ('<a href="/login">Log In</a><a href="/organization/kantipur-management-pvt-ltd">'
            "Kantipur Management Pvt Ltd</a>")
    soup = BeautifulSoup(html, "lxml")
    assert _org_from_links(soup, "https://kantipurjob.com/job/detail/x") == "Kantipur Management Pvt Ltd"


def test_employer_from_link_slug_when_text_is_truncated():
    html = '<a href="/employer/raintree-tours-and-travel-pvt-ltd/123">Raintree Tours and Travel Pvt...</a>'
    soup = BeautifulSoup(html, "lxml")
    assert _org_from_links(soup, "https://rojgarisanjal.com/x") == "Raintree Tours And Travel Pvt Ltd"


def test_employer_from_text_after_apply_before_line():
    text = "INVITATION FOR SEALED QUOTATION\nJob posted on 09 Dec, 2026\nApply before 16 Dec, 2026\nSOS Children's Villages Nepal\nShare"
    assert _org_from_text(text) == "SOS Children's Villages Nepal"


# ---------------------------------------------------------------- URL patterns from the report
def _src(sid):
    return next(s for s in yaml.safe_load(open(AGENTS_DIR / "sources.yaml", encoding="utf-8"))["sources"] if s["id"] == sid)


@pytest.mark.parametrize("sid,good,bad", [
    ("kumarijob", "https://www.kumarijob.com/palm-mind-ai/78597-mern-stack-developer",
     "https://www.kumarijob.com/jobs-in-nepal/administration-jobs-in-nepal"),
    ("rollingnexus", "https://rollingnexus.com/jobs/Province-Hospital-Gorkha/Staff-Nurse-6084",
     "https://rollingnexus.com/jobs/location/Lalitpur"),
])
def test_portal_patterns_match_real_listing_urls_only(sid, good, bad):
    src = _src(sid)
    assert scout._url_matches_source(good, src)
    assert not scout._url_matches_source(bad, src)


def test_disabled_and_rendered_sources_are_marked():
    assert _src("jobejee")["enabled"] is True
    assert _src("ppmo-official")["enabled"] is False
    for sid in ("bolpatra-egp", "lok-sewa-aayog", "ramrojob", "jobejee"):
        assert _src(sid)["render"] == "js"


# ---------------------------------------------------------------- JavaScript-only page in a real browser
SPA = """<!doctype html><html><body><div id=app>Loading...</div>
<script>setTimeout(()=>{document.getElementById('app').innerHTML=
'<a href="/notice/1001-tender-notice">Notice one</a><a href="/notice/1002-vacancy">Vacancy two</a>'},300)</script>
</body></html>"""


class _Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()
        self.wfile.write(SPA.encode())

    def log_message(self, *a):
        pass


def test_javascript_only_page_is_read_with_browser_render():
    pytest.importorskip("playwright")
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), _Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_address[1]}/"
    fetcher = _ResilientFetcher(timeout=10)
    try:
        status, html, err = fetcher.get(base, render=True)
        if status == 0 and err and ("Executable doesn't exist" in err or "Render failed" in err or "Playwright" in err):
            pytest.skip(f"browser not available here: {err[:80]}")
        assert len(BeautifulSoup(html, "lxml").find_all("a")) == 2   # links created by JavaScript are present
        plain_status, plain_html, _ = fetcher.get(base)  # without render the page is an empty shell
        assert BeautifulSoup(plain_html, "lxml").find_all("a") == []

        src = {"id": "t", "name": "Test", "url": base, "tier": 1, "type": "tender", "render": "js",
               "url_include_patterns": ["notice"]}
        cands, stat = _discover_source_candidates(fetcher, src, 3)
        assert len(cands) == 2 and stat.discovery_method == "browser"
    finally:
        fetcher.close()
        server.shutdown()


# ---------------------------------------------------------------- cards + pipeline
def test_card_renders_nepali_and_long_text():
    from social_card import FONT_DIR, generate_social_card
    assert (FONT_DIR / "Mukta-Bold.ttf").exists() and (FONT_DIR / "OFL.txt").exists()
    path, data_url = generate_social_card(
        content_type="tender", title="बोलपत्र आहवान — SOS बाल गाउँ नेपाल " * 3, organization="सोस बाल गाउँ नेपाल",
        location="Narayangarh, Chitwan, Bagmati Province, Nepal", deadline_ad="2026-12-30", slug="test-card-np",
    )
    assert path.exists() and data_url.startswith("data:image/jpeg;base64,")


def test_all_items_including_blogs_are_skipped_without_gemini_key(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    from run_pipeline import run_pipeline
    drafts = run_pipeline(mode="test", dry_run=True, offline=True)
    # Never publish raw portal text or short fallback blogs when GEMINI_API_KEY is missing
    assert drafts == []


def test_bolpatra_projects_url_matches():
    src = _src("bolpatra-egp")
    assert scout._url_matches_source(
        "https://bolpatra.gov.np/projects/d94b9dac-8034-43fa-82b4-f012b570a13b", src
    )


def test_external_social_and_portal_employers_are_ignored():
    html = (
        '<a href="https://www.linkedin.com/company/jobsnepal">Jobs Nepal post at LinkedIn</a>'
        '<a href="/company/detail">Detail</a>'
        '<a href="/company/kantipurjob-com">Kantipurjob Com</a>'
        '<a href="/employer/himalayan-bank/12">Himalayan Bank</a>'
    )
    soup = BeautifulSoup(html, "lxml")
    assert _org_from_links(soup, "https://www.jobsnepal.com/accountant-123") == "Himalayan Bank"
    assert not scout._usable_org("Jobs Nepal post at LinkedIn", "https://www.jobsnepal.com/x")
    assert not scout._usable_org("Detail", "https://www.jobsnepal.com/x")
    assert not scout._usable_org("Kantipurjob Com", "https://kantipurjob.com/job/detail/x")


def test_company_name_is_never_picked_as_job_title():
    url = "https://kantipurjob.com/job/detail/investment-manager-1"
    assert pick_title(["Kantipur Management Pvt Ltd"], url, exclude_org="Kantipur Management Pvt Ltd") == "Investment Manager"


def test_salary_regex_rejects_noise_and_handles_ranges():
    assert scout._extract_salary("2 years, experience required") == ""
    assert scout._extract_salary("Application fee Nrs. 20 only") == ""
    assert scout._extract_salary("Offered Salary: Nrs. 20K-25K per month") == "Nrs. 20K-25K per month"
    assert scout._extract_salary("Salary: NPR 45,000 - 60,000/month") == "NPR 45,000 - 60,000/month"


# ---------------------------------------------------------------- end-to-end through run_scout
JN_HOME = """<html><body>
<a href="/invitation-for-sealed-quotation-145349">INVITATION FOR SEALED QUOTATION</a>
<a href="/staff-nurse-145292">Staff Nurse</a></body></html>"""
JN_TENDER = """<html><head><title>INVITATION FOR SEALED QUOTATION - JobsNepal</title></head><body><main>
<h1>INVITATION FOR SEALED QUOTATION</h1><p>Job posted on 09 Dec, 2026</p><p>Apply before 16 Dec, 2026</p>
<p>SOS Children's Villages Nepal</p><p>Sealed quotations are invited from eligible suppliers for the supply of office
furniture. Quotation documents, eligibility requirements and the submission notice are available at the office.
Interested firms must submit valid registration, PAN and tax clearance documents before the deadline.</p></main></body></html>"""
JN_JOB = """<html><head><title>Staff Nurse - JobsNepal</title></head><body><main>
<h1>Staff Nurse</h1><p>Posted: 01 Dec, 2026</p><p>Apply before 20 Dec, 2026</p>
<a href="/employer/ceapred/8186">CEAPRED</a>
<p>Qualification: PCL Nursing with Nepal Nursing Council license. Experience: 2 years. Responsibilities include
patient care, vaccination and record keeping. Salary as per organization policy. How to apply: send CV by email
before the deadline mentioned above to the HR office.</p></main></body></html>"""


def test_run_scout_files_tender_separately_and_finds_employers(monkeypatch):
    pages = {
        "https://www.jobsnepal.com/": JN_HOME,
        "https://www.jobsnepal.com/invitation-for-sealed-quotation-145349": JN_TENDER,
        "https://www.jobsnepal.com/staff-nurse-145292": JN_JOB,
    }

    class Fake:
        def __init__(self, timeout=10.0):
            pass

        def get(self, url, render=False):
            return (200, pages[url], None) if url in pages else (404, "", "HTTP 404")

        def close(self):
            pass

    monkeypatch.setattr(scout, "_ResilientFetcher", Fake)
    monkeypatch.setenv("AGENT_REQUEST_DELAY_SEC", "0")
    monkeypatch.setenv("MAX_POSTING_AGE_DAYS", "-1")
    monkeypatch.setattr(
        scout, "load_sources_config",
        lambda path=scout.SOURCES_PATH: {"sources": [_src("jobsnepal")], "blog_topics": [], "blog_discovery_sources": []},
    )
    items, stats = scout.run_scout(per_source_limit=3, blog_limit=0, allow_offline_fallback=False)
    by_title = {i.title: i for i in items}
    tender = by_title["INVITATION FOR SEALED QUOTATION"]
    nurse = by_title["Staff Nurse"]
    assert tender.type == "tender" and tender.organization == "SOS Children's Villages Nepal"
    assert nurse.type == "job" and nurse.organization == "CEAPRED"
    assert nurse.deadline_ad == "2026-12-20"      # not the 01 Dec "Posted" date
    assert tender.deadline_ad == "2026-12-16"


def test_run_pipeline_cli_test_dry_run_offline_prints_staged_line():
    import subprocess
    import sys
    from pathlib import Path

    repo_root = Path(__file__).resolve().parents[2]
    proc = subprocess.run(
        [sys.executable, "agents/run_pipeline.py", "--test", "--dry-run", "--offline"],
        cwd=str(repo_root),
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, f"Pipeline exited {proc.returncode}:\n{proc.stdout}\n{proc.stderr}"
    assert "Staged:" in proc.stdout
    assert "Firestore write: SKIPPED (--dry-run)" in proc.stdout

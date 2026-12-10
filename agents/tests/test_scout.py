"""Offline checks of the scout against realistic portal HTML (no network)."""
import scout
from scout import _discover_source_candidates, _extract_detail_page, looks_like_listing, _url_matches_source

MERO_HOME = """
<html><body>
<nav><a href="/login">Login</a><a href="/employer-zone">Employers</a></nav>
<div class="job-card"><h2><a href="/senior-accountant-481">Senior Accountant</a></h2></div>
<div class="job-card"><h2><a href="/marketing-officer-482">Marketing Officer</a></h2></div>
<div class="job-card"><h2><a href="https://merojob.com/category/it-jobs">IT jobs</a></h2></div>
<a href="https://www.facebook.com/merojob">Facebook</a>
<a href="https://box.com/s/abc">Shared box.com file</a>
</body></html>"""

DETAIL = """
<html><head><script type="application/ld+json">
{"@type":"JobPosting","title":"Senior Accountant","hiringOrganization":{"@type":"Organization",
"name":"Himal Finance Pvt. Ltd.","logo":"/logos/himal.png"},"validThrough":"2026-12-31T00:00:00",
"description":"<p>Prepare monthly accounts. Experience 3 years. Apply with CV.</p>"}
</script></head><body><header><img src="/portal-logo.png"></header>
<main><h1>Senior Accountant</h1><p>Posted: 2026-12-02</p><p>Apply Before: Dec 31, 2026</p>
<p>Qualification: Bachelor in Commerce. Experience: 3 years. Salary NPR 60,000. Responsibilities include
reconciliation, VAT filing and audit support. How to apply: send CV by email before the deadline.</p></main></body></html>"""


class FakeFetcher:
    def __init__(self, pages):
        self.pages = pages

    def get(self, url):
        if url in self.pages:
            return 200, self.pages[url], None
        return 404, "", "HTTP 404"


SRC = {
    "id": "merojob", "name": "MeroJob", "url": "https://merojob.com/", "tier": 2, "type": "job",
    "link_selector": "h2 a, a[href]",
    "url_include_regex": r"^https://(?:www\.)?merojob\.com/[a-z0-9]+-[a-z0-9-]+/?$",
    "url_exclude_patterns": ["/employer-zone", "/category", "/login"],
}


def test_job_links_found_and_noise_filtered():
    cands, stat = _discover_source_candidates(FakeFetcher({"https://merojob.com/": MERO_HOME}), SRC, 3)
    urls = [c[0] for c in cands]
    assert "https://merojob.com/senior-accountant-481" in urls
    assert "https://merojob.com/marketing-officer-482" in urls
    assert not any("facebook" in u or "box.com" in u or "category" in u or "employer-zone" in u for u in urls)
    assert stat.links_found == len(cands) == 2


def test_known_urls_are_skipped_before_download():
    known = {"https://merojob.com/senior-accountant-481"}
    cands, _ = _discover_source_candidates(FakeFetcher({"https://merojob.com/": MERO_HOME}), SRC, 3, known_urls=known)
    assert [c[0] for c in cands] == ["https://merojob.com/marketing-officer-482"]


def test_detail_page_deadline_logo_and_employer():
    url = "https://merojob.com/senior-accountant-481"
    d = _extract_detail_page(FakeFetcher({url: DETAIL}), url, "Senior Accountant")
    assert d["deadline_ad"] == "2026-12-31"          # JSON-LD validThrough, not the 2026-12-02 posted date
    assert d["organization"] == "Himal Finance Pvt. Ltd."
    assert d["logo_hint"] == "https://merojob.com/logos/himal.png"   # employer logo, not /portal-logo.png
    assert d["detail_fetched"] == "1"
    assert looks_like_listing(d["raw_text"])


def test_listing_guard_rejects_non_vacancy_page():
    assert not looks_like_listing("Welcome to our careers blog. Read our latest stories about office life. " * 10)


def test_social_host_check_is_host_based():
    assert not _url_matches_source("https://www.facebook.com/merojob", SRC)
    # "x.com" used to be a plain substring and blocked any URL containing it
    src = dict(SRC, url="https://netboxx.com/", url_include_regex=None)
    assert _url_matches_source("https://netboxx.com/job-123", src)

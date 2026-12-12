from datetime import datetime, timezone

import source_check as sc


def test_detect_blocking_signals_challenge_and_tiny_page():
    # Cloudflare-style 403 challenge with cf-ray
    cf_html = "<html><title>Just a moment...</title><body>Checking your browser before accessing.</body></html>"
    sigs = sc.detect_blocking_signals(403, cf_html, {"cf-ray": "abc123-KTM"})
    assert "HTTP 403" in sigs
    assert "phrase:just a moment" in sigs
    assert "phrase:checking your browser" in sigs
    assert "cf-ray-challenge" in sigs

    # 429 rate-limit + captcha
    sigs_cap = sc.detect_blocking_signals(429, "<html><body>Please solve captcha. Access denied.</body></html>")
    assert "HTTP 429" in sigs_cap
    assert "phrase:captcha" in sigs_cap
    assert "phrase:access denied" in sigs_cap

    # Normal 200 page >= 2KB has no blocking signals
    ok_html = "<html><body>" + ("<a href='/job/1'>Accountant</a>" * 120) + "</body></html>"
    assert sc.detect_blocking_signals(200, ok_html, {"server": "nginx"}) == []


def test_parse_robots_txt_allows_disallows_and_crawl_delay():
    robots = """
User-agent: Googlebot
Disallow: /private/

User-agent: *
Crawl-delay: 5
Disallow: /jobs/
Allow: /jobs/public/
Disallow: /admin
Sitemap: https://examplejobs.np/sitemap.xml
Sitemap: https://examplejobs.np/sitemap-jobs.xml
"""
    r_disallowed = sc.parse_robots_txt(robots, "/jobs", "/jobs/senior-accountant-1")
    assert r_disallowed["listing_allowed"] is True
    assert r_disallowed["detail_allowed"] is False
    assert r_disallowed["crawl_delay"] == 5.0
    assert r_disallowed["sitemaps"] == [
        "https://examplejobs.np/sitemap.xml",
        "https://examplejobs.np/sitemap-jobs.xml",
    ]

    r_allowed = sc.parse_robots_txt(robots, "/jobs/public/", "/jobs/public/role-2")
    assert r_allowed["listing_allowed"] is True
    assert r_allowed["detail_allowed"] is True


def test_parse_sitemap_xml_lastmod_freshness_and_index():
    now = datetime(2026, 12, 12, 6, 0, 0, tzinfo=timezone.utc)
    src = {
        "id": "examplejobs",
        "url": "https://examplejobs.np/jobs",
        "url_include_patterns": ["/job/"],
    }
    urlset_xml = """<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://examplejobs.np/job/driver-kathmandu-1</loc>
    <lastmod>2026-12-12T03:00:00Z</lastmod>
  </url>
  <url>
    <loc>https://examplejobs.np/job/accountant-pokhara-2</loc>
    <lastmod>2026-12-10T06:00:00Z</lastmod>
  </url>
  <url>
    <loc>https://examplejobs.np/about-us</loc>
    <lastmod>2026-12-12T05:00:00Z</lastmod>
  </url>
</urlset>
"""
    res = sc.parse_sitemap_xml(urlset_xml, "https://examplejobs.np/", src, now_utc=now)
    assert res["kind"] == "urlset"
    assert len(res["matched_urls"]) == 2
    assert res["last_24h_count"] == 1
    assert res["newest_age_hours"] == 3.0

    index_xml = """<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <sitemap><loc>https://examplejobs.np/sitemap-jobs.xml</loc></sitemap>
</sitemapindex>
"""
    idx_res = sc.parse_sitemap_xml(index_xml, "https://examplejobs.np/", src, now_utc=now)
    assert idx_res["kind"] == "sitemapindex"
    assert idx_res["child_sitemaps"] == ["https://examplejobs.np/sitemap-jobs.xml"]


def test_extract_json_embedded_links_next_data_and_initial_state():
    src = {
        "id": "portal",
        "url": "https://portal.np/jobs",
        "url_include_patterns": ["/job/"],
    }
    html = """
<html><head>
<script id="__NEXT_DATA__" type="application/json">
{"props":{"pageProps":{"jobs":[{"url":"/job/react-dev-10"},{"url":"https://portal.np/job/driver-11"},{"url":"/about"}]}}}
</script>
<script>
window.__INITIAL_STATE__ = {"items": [{"link": "https://portal.np/job/nurse-12"}]};
</script>
</head><body></body></html>
"""
    links = sc.extract_json_embedded_links(html, "https://portal.np/jobs", src)
    assert links == [
        "https://portal.np/job/react-dev-10",
        "https://portal.np/job/driver-11",
        "https://portal.np/job/nurse-12",
    ]


def test_compute_verdict_and_priority_order():
    assert sc.compute_verdict(
        robots_disallowed=True,
        blocking_signals=[],
        plain_status=200,
        plain_links_count=5,
        browser_links_count=5,
        sitemap_links_count=0,
        feed_links_count=0,
        json_links_count=0,
        elapsed_ms=200,
        error_text=None,
    ) == "ROBOTS-DISALLOWED"

    assert sc.compute_verdict(
        robots_disallowed=False,
        blocking_signals=["HTTP 403"],
        plain_status=403,
        plain_links_count=0,
        browser_links_count=0,
        sitemap_links_count=0,
        feed_links_count=0,
        json_links_count=0,
        elapsed_ms=200,
        error_text="HTTP 403",
    ) == "CHALLENGE/BLOCKED"

    assert sc.compute_verdict(
        robots_disallowed=False,
        blocking_signals=[],
        plain_status=200,
        plain_links_count=0,
        browser_links_count=12,
        sitemap_links_count=0,
        feed_links_count=0,
        json_links_count=0,
        elapsed_ms=800,
        error_text=None,
    ) == "JS-ONLY"

    assert sc.compute_verdict(
        robots_disallowed=False,
        blocking_signals=[],
        plain_status=200,
        plain_links_count=10,
        browser_links_count=0,
        sitemap_links_count=0,
        feed_links_count=0,
        json_links_count=0,
        elapsed_ms=6200,
        error_text=None,
    ) == "SLOW"

    assert sc.compute_verdict(
        robots_disallowed=False,
        blocking_signals=[],
        plain_status=0,
        plain_links_count=0,
        browser_links_count=0,
        sitemap_links_count=0,
        feed_links_count=0,
        json_links_count=0,
        elapsed_ms=15000,
        error_text="ReadTimeout",
    ) == "ERROR"

    assert sc.compute_verdict(
        robots_disallowed=False,
        blocking_signals=[],
        plain_status=200,
        plain_links_count=10,
        browser_links_count=0,
        sitemap_links_count=0,
        feed_links_count=0,
        json_links_count=0,
        elapsed_ms=450,
        error_text=None,
    ) == "OPEN"

    ordered = sc._order_sources([{"id": "zzz"}, {"id": "lok-sewa-aayog"}, {"id": "merojob"}])
    assert [s["id"] for s in ordered] == ["merojob", "lok-sewa-aayog", "zzz"]

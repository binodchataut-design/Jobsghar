from __future__ import annotations

import asyncio
import sys
from pathlib import Path

AGENTS_DIR = Path(__file__).resolve().parents[1]
if str(AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(AGENTS_DIR))

import newsroom_crawlee as nc  # noqa: E402


def test_classify_zero_reason_403_blocked():
    reason = nc.classify_zero_reason(
        {
            "items_staged": 0,
            "http_status": 403,
            "response_bytes": 512,
            "anchor_links_found": 0,
            "kept_after_link_selector": 0,
            "detail_urls_selected": 0,
            "detail_pages_fetched": 0,
            "page_text_preview": "Access Denied - Cloudflare",
        }
    )
    assert reason == "blocked_or_http_error"


def test_classify_zero_reason_empty_html():
    reason = nc.classify_zero_reason(
        {
            "items_staged": 0,
            "http_status": 200,
            "response_bytes": 0,
            "anchor_links_found": 0,
            "kept_after_link_selector": 0,
            "detail_urls_selected": 0,
            "detail_pages_fetched": 0,
            "page_text_preview": "",
        }
    )
    assert reason == "empty_page"


def test_classify_zero_reason_all_filtered_by_age():
    reason = nc.classify_zero_reason(
        {
            "items_staged": 0,
            "http_status": 200,
            "response_bytes": 4096,
            "anchor_links_found": 12,
            "kept_after_link_selector": 4,
            "detail_urls_selected": 2,
            "detail_pages_fetched": 2,
            "dropped_by_filter": {"age": 2, "duplicate": 0, "allowlist": 8, "empty_body": 0},
            "page_text_preview": "Notice archive",
        }
    )
    assert reason == "all_filtered_by_age"


def test_classify_zero_reason_all_duplicates():
    reason = nc.classify_zero_reason(
        {
            "items_staged": 0,
            "http_status": 200,
            "response_bytes": 4096,
            "anchor_links_found": 10,
            "kept_after_link_selector": 2,
            "detail_urls_selected": 2,
            "detail_pages_fetched": 2,
            "dropped_by_filter": {"age": 0, "duplicate": 2, "allowlist": 8, "empty_body": 0},
            "page_text_preview": "Notices",
        }
    )
    assert reason == "all_duplicates"


def test_crawl_sources_records_403_preview_and_warnings(monkeypatch):
    block_html = (
        "<html><head><title>403 Forbidden</title></head>"
        "<body><h1>Access Denied</h1><p>Please verify you are human (Captcha required).</p></body></html>"
    )

    async def fake_pw(url: str, timeout_ms: int = 20000):
        return block_html, 403, url, 42

    monkeypatch.setattr(nc, "fetch_with_playwright_details", fake_pw)

    sources = [
        {
            "id": "bolpatra-egp",
            "name": "e-GP Bolpatra",
            "url": "https://bolpatra.gov.np/egp/",
            "type": "tender",
            "render": "js",
            "enabled": True,
        }
    ]
    items, stats = asyncio.run(nc.crawl_sources(sources, per_source_limit=2))
    assert items == []
    assert len(stats) == 1
    st = stats[0]
    assert st["http_status"] == 403
    assert st["final_url"] == "https://bolpatra.gov.np/egp/"
    assert st["fetch_time_ms"] == 42
    assert st["response_bytes"] == len(block_html.encode("utf-8"))
    assert st["zero_reason"] == "blocked_or_http_error"
    assert st["page_title"] == "403 Forbidden"
    assert "Access Denied" in st["page_text_preview"]

    summary = nc.build_ingest_summary(
        dry_run=True,
        limit=2,
        sources_checked=1,
        items=items,
        stats=stats,
    )
    assert len(summary["warnings"]) == 1
    assert "bolpatra-egp" in summary["warnings"][0]
    assert "blocked_or_http_error" in summary["warnings"][0]


def test_crawl_sources_empty_html_and_duplicates(monkeypatch):
    detail_html = (
        "<html><head><title>Public Notice 101</title></head>"
        "<body><h1>Public Notice 101</h1><p>"
        + ("Procurement notice details for Kathmandu office. " * 6)
        + "</p></body></html>"
    )
    listing_html = (
        "<html><head><title>Notices</title></head><body>"
        "<a href='/notice/101'>Notice 101</a>"
        "</body></html>"
    )

    async def fake_pw(url: str, timeout_ms: int = 20000):
        if "empty" in url:
            return "", 200, url, 15
        if url.endswith("/notice/101"):
            return detail_html, 200, url, 25
        return listing_html, 200, url, 20

    monkeypatch.setattr(nc, "fetch_with_playwright_details", fake_pw)

    sources = [
        {
            "id": "empty-src",
            "name": "Empty",
            "url": "https://example.org/empty",
            "type": "tender",
            "render": "js",
            "enabled": True,
        },
        {
            "id": "first-src",
            "name": "First",
            "url": "https://example.org/list1",
            "type": "tender",
            "render": "js",
            "enabled": True,
        },
        {
            "id": "dup-src",
            "name": "Dup",
            "url": "https://example.org/list2",
            "type": "tender",
            "render": "js",
            "enabled": True,
        },
    ]
    items, stats = asyncio.run(nc.crawl_sources(sources, per_source_limit=2))
    assert len(items) == 1
    assert stats[0]["zero_reason"] == "empty_page"
    assert stats[1]["items_staged"] == 1
    assert stats[1]["zero_reason"] is None
    assert stats[2]["items_staged"] == 0
    assert stats[2]["dropped_by_filter"]["duplicate"] == 1
    assert stats[2]["zero_reason"] == "all_duplicates"


def test_collect_zero_item_link_diagnostics_html_fixture():
    html = """
    <html>
      <body>
        <header>
          <a href="https://external.example.com/partner">Partner Portal</a>
          <a href="/about">About Us</a>
          <a href="/सूचना-पाटी">नयाँ सूचना</a>
        </header>
        <main id="content">
          <div class="notice-list">
            <a href="/notice/2026-01" class="notice-link">विज्ञापन नं. ०१/२०८३</a>
            <a href="/files/tor.pdf" class="plain-link">Download ToR PDF</a>
          </div>
          <button onclick="openNotice(42)">View Tender Details</button>
          <span role="link" onclick="goNext()">Next Page</span>
        </main>
      </body>
    </html>
    """
    source = {
        "id": "psc-test",
        "list_container_selector": ".notice-list",
        "link_selector": "a.notice-link",
    }
    diag = nc.collect_zero_item_link_diagnostics(html, "https://psc.gov.np/", source)

    anchors = diag["anchors_sample"]
    by_href = {a["href"]: a for a in anchors}

    # Same-site anchors appear before external anchors
    assert anchors[0]["href"].startswith("https://psc.gov.np/")
    assert anchors[-1]["href"] == "https://external.example.com/partner"

    # In-container vs outside, matching link_selector vs not
    assert by_href["https://psc.gov.np/notice/2026-01"]["in_container"] is True
    assert by_href["https://psc.gov.np/notice/2026-01"]["matches_link_selector"] is True

    assert by_href["https://psc.gov.np/files/tor.pdf"]["in_container"] is True
    assert by_href["https://psc.gov.np/files/tor.pdf"]["matches_link_selector"] is False

    assert by_href["https://psc.gov.np/about"]["in_container"] is False
    assert by_href["https://psc.gov.np/about"]["matches_link_selector"] is False

    # nav_candidates captures Nepali & English keywords
    nav_hrefs = {n["href"] for n in diag["nav_candidates"]}
    assert "https://psc.gov.np/notice/2026-01" in nav_hrefs
    assert "https://psc.gov.np/files/tor.pdf" in nav_hrefs
    assert "https://psc.gov.np/सूचना-पाटी" in nav_hrefs
    assert "https://psc.gov.np/about" not in nav_hrefs

    # clickable_without_href counts role=link and onclick elements without href
    clickable = diag["clickable_without_href"]
    assert clickable["count"] == 2
    assert clickable["sample_texts"] == ["View Tender Details", "Next Page"]


def test_enforce_summary_size_cap_truncates_large_payload():
    big_anchors = [
        {"text": f"Link {i} " + ("x" * 60), "href": f"https://psc.gov.np/n/{i}", "in_container": True, "matches_link_selector": False}
        for i in range(80)
    ]
    summary = nc.build_ingest_summary(
        dry_run=True,
        limit=2,
        sources_checked=1,
        items=[],
        stats=[
            {
                "source_id": "huge",
                "items_staged": 0,
                "http_status": 200,
                "zero_reason": "no_matching_links",
                "anchors_sample": big_anchors * 20,
                "nav_candidates": big_anchors * 20,
            }
        ],
    )
    assert summary["truncated"] is True
    assert "truncation_note" in summary
    assert len(summary["source_stats"][0]["anchors_sample"]) <= 25


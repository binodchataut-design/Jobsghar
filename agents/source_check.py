"""
Read-only diagnostic script for JobsGhar newsroom agent sources.

Never calls Gemini, never writes to Firestore, never modifies sources.yaml,
and never attempts to bypass blocks, challenges or robots.txt rules.

Usage:
  python agents/source_check.py [--only merojob,jobsnepal] [--extra-urls https://...]
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from typing import Any
from urllib.parse import urljoin, urlparse

from bs4 import BeautifulSoup

AGENTS_DIR = Path(__file__).resolve().parent
if str(AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(AGENTS_DIR))

from config import normalize_url, sanitize_contact_phone  # noqa: E402
import scout  # noqa: E402

PRIORITY_ORDER = [
    "merojob",
    "ramrojob",
    "merorojgari",
    "rollingnexus",
    "jobsnepal",
    "kumarijob",
    "necojobs",
    "kantipurjob",
    "bolpatra-egp",
    "lok-sewa-aayog",
]

_INTERSTITIAL_PHRASES = (
    "just a moment",
    "checking your browser",
    "attention required",
)

_ZERO_ANCHOR_BLOCK_PHRASES = (
    "just a moment",
    "checking your browser",
    "attention required",
    "verify you are human",
    "captcha",
    "access denied",
)

_RAW_DATE_SNIPPET_RE = re.compile(
    r"(?:posted(?:\s+on)?|published(?:\s+on)?|deadline|apply\s+before|closing\s+date|"
    r"last\s+date|expires?\s+(?:on|in)?|प्रकाशित\s*मिति|अन्तिम\s*मिति)\s*[:\-–]?\s*[^\n|]{3,48}",
    re.I,
)

_INLINE_URL_RE = re.compile(
    r"""["'](https?://[^"'\s<>]+|/[a-zA-Z0-9_\-./]+)["']"""
)


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _parse_iso_or_rfc_datetime(raw: str) -> datetime | None:
    text = (raw or "").strip()
    if not text:
        return None
    try:
        iso = text.replace("Z", "+00:00")
        dt = datetime.fromisoformat(iso)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except ValueError:
        pass
    try:
        dt = parsedate_to_datetime(text)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except Exception:
        pass
    m = re.match(r"^(\d{4}-\d{2}-\d{2})", text)
    if m:
        try:
            return datetime.fromisoformat(m.group(1)).replace(tzinfo=timezone.utc)
        except ValueError:
            return None
    return None


def inspect_page_anatomy(html: str) -> dict[str, Any]:
    """Inspect visible text length, script bytes, JSON blobs, <title>, and first 200 chars."""
    if not html:
        return {
            "visible_text_len": 0,
            "script_bytes": 0,
            "has_json_blobs": False,
            "title": "",
            "visible_preview": "",
        }
    soup = BeautifulSoup(html, "lxml")
    title = " ".join((soup.title.string or "").split()) if soup.title and soup.title.string else ""
    script_bytes = 0
    has_json_blobs = False
    for sc_tag in soup.find_all("script"):
        raw = sc_tag.string or sc_tag.get_text() or ""
        script_bytes += len(raw.encode("utf-8", errors="ignore"))
        sid = (sc_tag.get("id") or "").strip()
        stype = (sc_tag.get("type") or "").strip().lower()
        if sid == "__NEXT_DATA__" or stype == "application/json" or "__INITIAL_STATE__" in raw or ('{"' in raw and len(raw) > 200):
            has_json_blobs = True

    for noise in soup.find_all(["script", "style", "noscript", "svg", "template"]):
        noise.decompose()
    visible = " ".join(soup.get_text(" ", strip=True).split())
    return {
        "visible_text_len": len(visible),
        "script_bytes": script_bytes,
        "has_json_blobs": has_json_blobs,
        "title": title[:160],
        "visible_preview": visible[:200],
    }


def detect_blocking_signals(
    status: int,
    html: str,
    headers: dict[str, str] | None = None,
    raw_anchors_count: int | None = None,
) -> list[str]:
    """
    Detect genuine interstitial/blocking signals without false positives on normal pages
    that happen to have Cloudflare headers or login/captcha scripts.
    """
    signals: list[str] = []
    body = html or ""
    low = body.lower()

    if status in (403, 429, 503):
        signals.append(f"HTTP {status}")

    anatomy = inspect_page_anatomy(body)
    visible_len = anatomy["visible_text_len"]
    if raw_anchors_count is None and body:
        try:
            raw_anchors_count = len(BeautifulSoup(body, "lxml").find_all("a", href=True))
        except Exception:
            raw_anchors_count = 0

    if visible_len < 3000:
        for phrase in _INTERSTITIAL_PHRASES:
            if phrase in low:
                signals.append(f"interstitial:{phrase}")

    if raw_anchors_count == 0:
        for phrase in _ZERO_ANCHOR_BLOCK_PHRASES:
            if phrase in low:
                signals.append(f"zero-anchor:{phrase}")

    return list(dict.fromkeys(signals))


def parse_robots_txt(
    robots_text: str,
    listing_path: str,
    detail_sample_path: str | None = None,
) -> dict[str, Any]:
    """Parse robots.txt for generic crawlers (User-agent: *)."""
    rules: list[tuple[str, str]] = []
    crawl_delay: float | None = None
    sitemaps: list[str] = []
    in_star_group = False
    saw_directive_in_group = False

    for raw_line in (robots_text or "").splitlines():
        line = raw_line.split("#", 1)[0].strip()
        if not line:
            in_star_group = False
            saw_directive_in_group = False
            continue
        if ":" not in line:
            continue
        field, value = [p.strip() for p in line.split(":", 1)]
        fl = field.lower()

        if fl == "sitemap" and value:
            sitemaps.append(value)
            continue

        if fl == "user-agent":
            if saw_directive_in_group:
                in_star_group = False
                saw_directive_in_group = False
            if value.strip() == "*":
                in_star_group = True
            continue

        if not in_star_group:
            continue

        saw_directive_in_group = True
        if fl in ("disallow", "allow"):
            rules.append((fl, value))
        elif fl == "crawl-delay":
            try:
                crawl_delay = float(value)
            except ValueError:
                pass

    def _matches(pattern: str, path: str) -> bool:
        if not pattern:
            return False
        escaped = re.escape(pattern).replace(r"\*", ".*")
        if pattern.endswith("$"):
            escaped = escaped[:-2] + "$"
        return bool(re.match("^" + escaped, path))

    def _is_allowed(path: str) -> tuple[bool, str | None]:
        norm_path = path if path.startswith("/") else "/" + path
        best_len = -1
        best_allow = True
        best_rule: str | None = None
        for kind, pat in rules:
            if not pat:
                continue
            if _matches(pat, norm_path):
                pat_len = len(pat)
                if pat_len > best_len or (pat_len == best_len and kind == "allow"):
                    best_len = pat_len
                    best_allow = kind == "allow"
                    best_rule = f"{kind.title()}: {pat}"
        return best_allow, best_rule

    listing_ok, listing_rule = _is_allowed(listing_path or "/")
    detail_ok = True
    detail_rule = None
    if detail_sample_path:
        detail_ok, detail_rule = _is_allowed(detail_sample_path)

    return {
        "listing_allowed": listing_ok,
        "detail_allowed": detail_ok,
        "listing_rule": listing_rule,
        "detail_rule": detail_rule,
        "crawl_delay": crawl_delay,
        "sitemaps": list(dict.fromkeys(sitemaps)),
    }


def extract_listing_links_from_html(
    html: str,
    base_url: str,
    src: dict[str, Any],
) -> tuple[int, list[str]]:
    """Extract raw anchor count and source-matched URLs using the source's own selectors/patterns."""
    if not html:
        return 0, []
    soup = BeautifulSoup(html, "lxml")
    for noise in soup.select(scout._NOISE_SELECTORS):
        noise.decompose()

    scope = soup
    list_sel = src.get("list_container_selector")
    if list_sel:
        found = soup.select_one(list_sel)
        if found is not None:
            scope = found

    all_anchors = scope.find_all("a", href=True)
    if not all_anchors and scope is not soup:
        scope = soup
        all_anchors = soup.find_all("a", href=True)

    link_sel = src.get("link_selector", "a[href]")
    selected = scope.select(link_sel)
    ordered = list(dict.fromkeys(list(selected) + all_anchors))

    matched: list[str] = []
    seen: set[str] = set()
    for a in ordered:
        href = (a.get("href") or "").strip()
        if not href or href.startswith(("#", "javascript:")):
            continue
        full = normalize_url(urljoin(base_url, href))
        if not full or full in seen:
            continue
        if scout._url_matches_source(full, src):
            seen.add(full)
            matched.append(full)
    return len(all_anchors), matched


def _walk_json_for_urls(obj: Any, base_url: str, src: dict[str, Any], out: list[str], seen: set[str]) -> None:
    if isinstance(obj, dict):
        for v in obj.values():
            _walk_json_for_urls(v, base_url, src, out, seen)
    elif isinstance(obj, list):
        for item in obj:
            _walk_json_for_urls(item, base_url, src, out, seen)
    elif isinstance(obj, str):
        val = obj.strip()
        if not val or " " in val or len(val) > 300:
            return
        if val.startswith(("http://", "https://", "/")):
            full = normalize_url(urljoin(base_url, val))
            if full and full not in seen and scout._url_matches_source(full, src):
                seen.add(full)
                out.append(full)


def extract_json_embedded_links(
    html: str,
    base_url: str,
    src: dict[str, Any],
) -> list[str]:
    """
    Find matching URLs inside __NEXT_DATA__, application/json scripts,
    window.__INITIAL_STATE__, and inline <script> URL literals.
    """
    if not html:
        return []
    soup = BeautifulSoup(html, "lxml")
    found: list[str] = []
    seen: set[str] = set()

    for script in soup.find_all("script"):
        sid = (script.get("id") or "").strip()
        stype = (script.get("type") or "").strip().lower()
        raw = (script.string or script.get_text() or "").strip()
        if not raw:
            continue

        if sid == "__NEXT_DATA__" or stype == "application/json":
            try:
                parsed = json.loads(raw)
                _walk_json_for_urls(parsed, base_url, src, found, seen)
                continue
            except Exception:
                pass
        elif "__INITIAL_STATE__" in raw:
            m = re.search(r"window\.__INITIAL_STATE__\s*=\s*(\{[\s\S]*?\})\s*(?:;|$)", raw)
            if m:
                try:
                    parsed = json.loads(m.group(1))
                    _walk_json_for_urls(parsed, base_url, src, found, seen)
                    continue
                except Exception:
                    pass

        # Fallback: scan inline script strings for URLs/paths matching the source's own pattern
        for m_url in _INLINE_URL_RE.finditer(raw):
            candidate = m_url.group(1).strip()
            full = normalize_url(urljoin(base_url, candidate))
            if full and full not in seen and scout._url_matches_source(full, src):
                seen.add(full)
                found.append(full)
    return found


def parse_sitemap_xml(
    xml_text: str,
    base_url: str,
    src: dict[str, Any],
    now_utc: datetime | None = None,
) -> dict[str, Any]:
    """
    Parse sitemap <urlset> or <sitemapindex>.
    Child sitemaps and matched URLs are ordered newest lastmod first.
    """
    now = now_utc or _now_utc()
    out: dict[str, Any] = {
        "kind": "unknown",
        "child_sitemaps": [],
        "matched_urls": [],
        "newest_lastmod": None,
        "newest_age_hours": None,
        "last_24h_count": 0,
    }
    if not xml_text or "<" not in xml_text:
        return out
    try:
        root = ET.fromstring(xml_text.strip())
    except ET.ParseError:
        return out

    tag = root.tag.rsplit("}", 1)[-1].lower()
    if tag == "sitemapindex":
        out["kind"] = "sitemapindex"
        children: list[tuple[datetime, str]] = []
        for sm in root:
            loc = (sm.findtext("{*}loc") or "").strip()
            if not loc:
                continue
            lm = _parse_iso_or_rfc_datetime(sm.findtext("{*}lastmod") or "")
            sort_dt = lm or datetime(1970, 1, 1, tzinfo=timezone.utc)
            children.append((sort_dt, loc))
        children.sort(key=lambda pair: pair[0], reverse=True)
        out["child_sitemaps"] = [c[1] for c in children]
        return out

    if tag != "urlset":
        return out

    out["kind"] = "urlset"
    newest_dt: datetime | None = None
    seen: set[str] = set()
    dated_urls: list[tuple[datetime, str]] = []
    for url_el in root:
        loc = (url_el.findtext("{*}loc") or "").strip()
        lastmod = (url_el.findtext("{*}lastmod") or "").strip()
        if not loc:
            continue
        full = normalize_url(urljoin(base_url, loc))
        if not full or not scout._url_matches_source(full, src):
            continue
        dt = _parse_iso_or_rfc_datetime(lastmod)
        if full not in seen:
            seen.add(full)
            dated_urls.append((dt or datetime(1970, 1, 1, tzinfo=timezone.utc), full))
        if dt is not None:
            age_h = max(0.0, (now - dt).total_seconds() / 3600.0)
            if age_h <= 24.0:
                out["last_24h_count"] += 1
            if newest_dt is None or dt > newest_dt:
                newest_dt = dt
                out["newest_lastmod"] = dt.isoformat()
                out["newest_age_hours"] = round(age_h, 1)

    dated_urls.sort(key=lambda pair: pair[0], reverse=True)
    out["matched_urls"] = [u for _, u in dated_urls]
    return out


def parse_feed_xml(
    xml_text: str,
    base_url: str,
    src: dict[str, Any],
    now_utc: datetime | None = None,
) -> dict[str, Any]:
    """Parse RSS 2.0 or Atom feed and return matched URLs, newest pubDate/updated, and 24h count."""
    now = now_utc or _now_utc()
    out: dict[str, Any] = {
        "matched_urls": [],
        "newest_pubdate": None,
        "newest_age_hours": None,
        "last_24h_count": 0,
    }
    if not xml_text or "<" not in xml_text:
        return out
    try:
        root = ET.fromstring(xml_text.strip())
    except ET.ParseError:
        return out

    newest_dt: datetime | None = None
    seen: set[str] = set()
    entries = root.findall(".//item") or root.findall(".//{*}entry")
    for item in entries:
        link = (item.findtext("link") or "").strip()
        if not link:
            link_el = item.find("{*}link")
            if link_el is not None:
                link = (link_el.get("href") or link_el.text or "").strip()
        pub_raw = (
            item.findtext("pubDate")
            or item.findtext("{*}updated")
            or item.findtext("{*}published")
            or ""
        ).strip()
        if not link:
            continue
        full = normalize_url(urljoin(base_url, link))
        if not full or not scout._url_matches_source(full, src):
            continue
        if full not in seen:
            seen.add(full)
            out["matched_urls"].append(full)
        dt = _parse_iso_or_rfc_datetime(pub_raw)
        if dt is not None:
            age_h = max(0.0, (now - dt).total_seconds() / 3600.0)
            if age_h <= 24.0:
                out["last_24h_count"] += 1
            if newest_dt is None or dt > newest_dt:
                newest_dt = dt
                out["newest_pubdate"] = dt.isoformat()
                out["newest_age_hours"] = round(age_h, 1)
    return out


def compute_verdict(
    *,
    robots_disallowed: bool,
    blocking_signals: list[str],
    plain_status: int,
    plain_links_count: int,
    browser_links_count: int,
    sitemap_links_count: int,
    feed_links_count: int,
    json_links_count: int,
    elapsed_ms: int,
    error_text: str | None,
) -> str:
    if robots_disallowed:
        return "ROBOTS-DISALLOWED"
    total_links = max(
        plain_links_count,
        browser_links_count,
        sitemap_links_count,
        feed_links_count,
        json_links_count,
    )
    # If links were found by any method, the verdict can NEVER be blocked
    if total_links > 0:
        if plain_links_count == 0 and browser_links_count > 0:
            return "JS-ONLY"
        if elapsed_ms >= 5000:
            return "SLOW"
        return "OPEN"
    if blocking_signals:
        return "CHALLENGE/BLOCKED"
    if plain_status == 0 or plain_status >= 500 or error_text:
        return "ERROR"
    return "OPEN"


def build_recommendation(
    *,
    enabled: bool,
    verdict: str,
    best_method: str,
    links_found: int,
    posted_date_readable: bool,
    raw_links_seen: int,
) -> str:
    prefix = "[DISABLED] " if not enabled else ""
    if verdict == "ROBOTS-DISALLOWED":
        return f"{prefix}robots disallow: do not crawl"
    if verdict == "CHALLENGE/BLOCKED":
        return f"{prefix}blocked from GitHub servers: do not use"
    if verdict == "ERROR":
        return f"{prefix}unreachable or server error: check url"
    if best_method == "sitemap":
        if not posted_date_readable and links_found > 0:
            return f"{prefix}use sitemap (no usable posted date on detail)"
        return f"{prefix}use sitemap"
    if best_method == "feed":
        return f"{prefix}use feed"
    if verdict == "JS-ONLY":
        return f"{prefix}needs render: js"
    if links_found == 0 and raw_links_seen > 0:
        return f"{prefix}selectors outdated: 0/{raw_links_seen} links matched pattern"
    if links_found == 0:
        return f"{prefix}selectors outdated: 0 links found"
    if not posted_date_readable:
        return f"{prefix}no usable posted date"
    return f"{prefix}ok ({best_method})"


def _probe_http_headers(url: str, timeout: float = 10.0) -> tuple[int, dict[str, str], str | None]:
    try:
        import httpx

        with httpx.Client(headers=scout.BROWSER_HEADERS, timeout=timeout, follow_redirects=True) as client:
            r = client.get(url)
            return int(r.status_code), {k.lower(): v for k, v in r.headers.items()}, None
    except Exception as exc:
        return 0, {}, f"{type(exc).__name__}: {str(exc)[:100]}"


def _render_for_source_check(
    fetcher: scout._ResilientFetcher,
    url: str,
    src: dict[str, Any],
) -> tuple[int, str, str, str | None]:
    """
    Browser render with wait_until='domcontentloaded', up to 8s wait for first matching link,
    and 45s total limit. Returns (status, html, state_label, error).
    """
    try:
        if fetcher._pw is None:
            from playwright.sync_api import sync_playwright  # type: ignore

            fetcher._pw = sync_playwright().start()
            fetcher._browser = fetcher._pw.chromium.launch()
        page = fetcher._browser.new_page(
            user_agent=scout.BROWSER_HEADERS["User-Agent"],
            locale="en-US",
            viewport={"width": 1366, "height": 900},
        )
        try:
            resp = page.goto(url, wait_until="domcontentloaded", timeout=45000)
            link_sel = src.get("link_selector") or "a[href]"
            try:
                page.wait_for_selector(link_sel, timeout=8000)
            except Exception:
                page.wait_for_timeout(1500)
            html = page.content()
            return (resp.status if resp else 200), html, "ran", None
        finally:
            page.close()
    except ImportError:
        return 0, "", "skipped: Playwright not installed", "Playwright not installed"
    except Exception as exc:
        msg = f"{type(exc).__name__}: {str(exc)[:100]}"
        if "timeout" in msg.lower():
            return 0, "", f"timed_out ({msg})", msg
        return 0, "", f"failed ({msg})", msg


def _find_feed_urls_in_html(html: str, base_url: str) -> list[str]:
    if not html:
        return []
    soup = BeautifulSoup(html, "lxml")
    urls: list[str] = []
    for link in soup.find_all("link", rel=True):
        rels = [r.lower() for r in (link.get("rel") or [])]
        ltype = (link.get("type") or "").lower()
        href = (link.get("href") or "").strip()
        if "alternate" in rels and ("rss" in ltype or "atom" in ltype) and href:
            urls.append(urljoin(base_url, href))
    return list(dict.fromkeys(urls))


def _check_single_source(
    fetcher: scout._ResilientFetcher,
    src: dict[str, Any],
    timeout: float,
) -> dict[str, Any]:
    url = src["url"]
    parsed = urlparse(url)
    origin = f"{parsed.scheme}://{parsed.netloc}"

    # 1. Reachability (plain HTTP with 1 retry)
    t0 = time.monotonic()
    plain_status, plain_html, plain_err = fetcher.get(url, render=False)
    if plain_status == 0 or not plain_html:
        time.sleep(0.5)
        plain_status, plain_html, plain_err = fetcher.get(url, render=False)
    elapsed_ms = int((time.monotonic() - t0) * 1000)

    hdr_status, hdrs, _ = _probe_http_headers(url, timeout=min(timeout, 8.0))
    if plain_status == 0 and hdr_status:
        plain_status = hdr_status
    server_header = hdrs.get("server", "")
    plain_method = "curl_cffi" if scout.HAS_CURL_CFFI else "httpx"
    plain_bytes = len((plain_html or "").encode("utf-8", errors="ignore"))
    anatomy = inspect_page_anatomy(plain_html)

    # 2. Listing links: plain HTML + JSON/inline scripts
    plain_raw_count, plain_links = extract_listing_links_from_html(plain_html, url, src)
    json_links = extract_json_embedded_links(plain_html, url, src)

    # 3. Blocking signals (calibrated against genuine interstitials)
    blocking_signals = detect_blocking_signals(
        plain_status,
        plain_html,
        hdrs,
        raw_anchors_count=plain_raw_count,
    )

    # 4. robots.txt
    robots_url = f"{origin}/robots.txt"
    r_status, r_text, _ = fetcher.get(robots_url, render=False)
    detail_sample_hint = None
    pats = src.get("url_include_patterns") or []
    if pats and isinstance(pats[0], str) and pats[0].startswith("/"):
        detail_sample_hint = pats[0].rstrip("/") + "/sample-job-1"
    robots_info = (
        parse_robots_txt(r_text, parsed.path or "/", detail_sample_hint)
        if r_status == 200 and r_text
        else {
            "listing_allowed": True,
            "detail_allowed": True,
            "listing_rule": None,
            "detail_rule": None,
            "crawl_delay": None,
            "sitemaps": [],
        }
    )

    # 5. Browser test: ALWAYS run for any source with 0 plain links (unless robots-disallowed)
    browser_status = 0
    browser_links: list[str] = []
    browser_raw_count = 0
    browser_err: str | None = None
    browser_step_state = "skipped (plain links found)"
    should_try_browser = (
        str(src.get("render", "")).lower() == "js"
        or len(plain_links) == 0
    )
    if should_try_browser:
        if not robots_info["listing_allowed"]:
            browser_step_state = "skipped (robots disallowed)"
        else:
            b_status, b_html, b_state, b_err = _render_for_source_check(fetcher, url, src)
            browser_status = b_status
            browser_step_state = b_state
            browser_err = b_err
            if b_html:
                browser_raw_count, browser_links = extract_listing_links_from_html(b_html, url, src)
                if not json_links:
                    json_links = extract_json_embedded_links(b_html, url, src)

    # 6. Sitemaps (always test every sitemap in robots.txt + configured + defaults, follow up to 3 child sitemaps)
    sitemap_candidates: list[str] = []
    sitemap_candidates.extend(robots_info.get("sitemaps") or [])
    if src.get("sitemap_url"):
        sitemap_candidates.append(str(src["sitemap_url"]))
    sitemap_candidates.extend([f"{origin}/sitemap.xml", f"{origin}/sitemap_index.xml"])
    sitemap_candidates = list(dict.fromkeys(sitemap_candidates))

    sitemap_results: list[dict[str, Any]] = []
    best_sitemap_links: list[str] = []
    best_sitemap_age: float | None = None
    sitemap_24h = 0

    for sm_url in sitemap_candidates:
        sm_status, sm_xml, _ = fetcher.get(sm_url, render=False)
        if sm_status != 200 or not sm_xml:
            continue
        parsed_sm = parse_sitemap_xml(sm_xml, url, src)
        if parsed_sm["kind"] == "sitemapindex":
            for child in parsed_sm["child_sitemaps"][:3]:
                c_status, c_xml, _ = fetcher.get(child, render=False)
                if c_status == 200 and c_xml:
                    child_parsed = parse_sitemap_xml(c_xml, url, src)
                    sitemap_results.append({"url": child, **child_parsed})
                    if len(child_parsed["matched_urls"]) > len(best_sitemap_links):
                        best_sitemap_links = child_parsed["matched_urls"]
                    if child_parsed["newest_age_hours"] is not None:
                        if best_sitemap_age is None or child_parsed["newest_age_hours"] < best_sitemap_age:
                            best_sitemap_age = child_parsed["newest_age_hours"]
                    sitemap_24h += child_parsed["last_24h_count"]
        elif parsed_sm["kind"] == "urlset":
            sitemap_results.append({"url": sm_url, **parsed_sm})
            if len(parsed_sm["matched_urls"]) > len(best_sitemap_links):
                best_sitemap_links = parsed_sm["matched_urls"]
            if parsed_sm["newest_age_hours"] is not None:
                if best_sitemap_age is None or parsed_sm["newest_age_hours"] < best_sitemap_age:
                    best_sitemap_age = parsed_sm["newest_age_hours"]
            sitemap_24h += parsed_sm["last_24h_count"]

    feed_candidates = _find_feed_urls_in_html(plain_html, url) + [
        f"{origin}/feed",
        f"{origin}/rss",
        f"{origin}/rss.xml",
    ]
    feed_candidates = list(dict.fromkeys(feed_candidates))
    best_feed_links: list[str] = []
    best_feed_age: float | None = None
    feed_24h = 0
    feed_results: list[dict[str, Any]] = []
    for f_url in feed_candidates:
        f_status, f_xml, _ = fetcher.get(f_url, render=False)
        if f_status == 200 and f_xml and ("<rss" in f_xml.lower() or "<feed" in f_xml.lower()):
            pf = parse_feed_xml(f_xml, url, src)
            feed_results.append({"url": f_url, **pf})
            if len(pf["matched_urls"]) > len(best_feed_links):
                best_feed_links = pf["matched_urls"]
            if pf["newest_age_hours"] is not None:
                if best_feed_age is None or pf["newest_age_hours"] < best_feed_age:
                    best_feed_age = pf["newest_age_hours"]
            feed_24h += pf["last_24h_count"]

    method_pools = [
        ("sitemap", best_sitemap_links),
        ("feed", best_feed_links),
        ("plain-html", plain_links),
        ("json-embedded", json_links),
        ("browser", browser_links),
    ]
    best_method = "none"
    best_links: list[str] = []
    for m_name, m_links in method_pools:
        if len(m_links) > len(best_links):
            best_method = m_name
            best_links = m_links

    robots_disallowed = (not robots_info["listing_allowed"]) or (not robots_info["detail_allowed"])
    verdict = compute_verdict(
        robots_disallowed=robots_disallowed,
        blocking_signals=blocking_signals,
        plain_status=plain_status,
        plain_links_count=len(plain_links),
        browser_links_count=len(browser_links),
        sitemap_links_count=len(best_sitemap_links),
        feed_links_count=len(best_feed_links),
        json_links_count=len(json_links),
        elapsed_ms=elapsed_ms,
        error_text=plain_err or browser_err,
    )

    # 7. Detail page test (up to 2 URLs from best method)
    detail_tests: list[dict[str, Any]] = []
    posted_readable = False
    use_render_for_detail = str(src.get("render", "")).lower() == "js" or best_method == "browser"
    if not robots_disallowed and verdict != "CHALLENGE/BLOCKED":
        for d_url in best_links[:2]:
            detail = scout._extract_detail_page(
                fetcher,
                d_url,
                fallback_text="",
                render=use_render_for_detail,
                detail_selector=src.get("detail_container_selector"),
            )
            raw_text = detail.get("raw_text") or ""
            raw_date_snippets = [m.group(0).strip() for m in _RAW_DATE_SNIPPET_RE.finditer(raw_text)][:4]
            if detail.get("posted_at"):
                posted_readable = True
            phone_found = ""
            m_phone = re.search(r"(?:\+?977[\s\-]?)?(?:9[78]\d[\d\s\-]{7,10}|0\d[\d\s\-]{6,10})", raw_text)
            if m_phone:
                phone_found = sanitize_contact_phone(m_phone.group(0))
            detail_tests.append(
                {
                    "url": d_url,
                    "has_jsonld_jobposting": bool(detail.get("jsonld_desc")),
                    "fields_extracted": {
                        "title": bool(detail.get("title")),
                        "employer": bool(detail.get("organization")),
                        "location": bool(detail.get("location")),
                        "posted_date": bool(detail.get("posted_at")),
                        "deadline": bool(detail.get("deadline_ad") or detail.get("deadline_bs")),
                        "openings": bool(detail.get("vacancy_count")),
                        "salary": bool(detail.get("salary")),
                        "phone": bool(phone_found),
                    },
                    "parsed_values": {
                        "title": (detail.get("title") or "")[:80],
                        "employer": (detail.get("organization") or "")[:60],
                        "location": detail.get("location") or "",
                        "posted_at": detail.get("posted_at") or "",
                        "deadline_ad": detail.get("deadline_ad") or "",
                        "deadline_bs": detail.get("deadline_bs") or "",
                        "vacancy_count": detail.get("vacancy_count") or "",
                        "salary": detail.get("salary") or "",
                        "phone": phone_found,
                    },
                    "raw_date_snippets": raw_date_snippets,
                }
            )

    newest_age_hours = best_sitemap_age if best_sitemap_age is not None else best_feed_age
    est_24h = max(sitemap_24h, feed_24h)
    raw_seen = max(plain_raw_count, browser_raw_count)
    recommendation = build_recommendation(
        enabled=bool(src.get("enabled", True)),
        verdict=verdict,
        best_method=best_method,
        links_found=len(best_links),
        posted_date_readable=posted_readable,
        raw_links_seen=raw_seen,
    )

    return {
        "id": src["id"],
        "name": src.get("name", src["id"]),
        "enabled": bool(src.get("enabled", True)),
        "type": src.get("type", "job"),
        "url": url,
        "verdict": verdict,
        "reachability": {
            "http_status": plain_status,
            "browser_status": browser_status,
            "browser_step": browser_step_state,
            "elapsed_ms": elapsed_ms,
            "bytes": plain_bytes,
            "server": server_header,
            "method": plain_method,
            "error": plain_err or browser_err or "",
        },
        "page_anatomy": anatomy,
        "blocking_signals": blocking_signals,
        "robots": robots_info,
        "discovery": {
            "best_method": best_method,
            "links_found": len(best_links),
            "plain_raw_anchors": plain_raw_count,
            "plain_matched": len(plain_links),
            "plain_samples": plain_links[:3],
            "browser_raw_anchors": browser_raw_count,
            "browser_matched": len(browser_links),
            "browser_samples": browser_links[:3],
            "json_matched": len(json_links),
            "json_samples": json_links[:3],
            "sitemap_matched": len(best_sitemap_links),
            "sitemap_urls_checked": [s["url"] for s in sitemap_results],
            "sitemap_details": [
                {"url": s["url"], "matched": len(s["matched_urls"]), "newest_lastmod": s["newest_lastmod"]}
                for s in sitemap_results
            ],
            "feed_matched": len(best_feed_links),
            "feed_urls_checked": [f["url"] for f in feed_results],
        },
        "freshness": {
            "newest_age_hours": newest_age_hours,
            "estimated_last_24h": est_24h,
            "posted_date_readable": posted_readable,
        },
        "detail_tests": detail_tests,
        "recommendation": recommendation,
    }


def format_report(results: list[dict[str, Any]]) -> str:
    lines: list[str] = []
    lines.append("JobsGhar Newsroom Source Check (Read-Only Diagnostic)")
    lines.append(f"Generated at (UTC): {_now_utc().isoformat()}")
    lines.append("")
    lines.append(
        f"{'SOURCE':<20} | {'VERDICT':<18} | {'BEST METHOD':<13} | {'LINKS':>5} | {'NEWEST(H)':>9} | {'POSTED':<6} | RECOMMENDATION"
    )
    lines.append("-" * 124)
    for r in results:
        age_str = (
            f"{r['freshness']['newest_age_hours']:.1f}"
            if r["freshness"]["newest_age_hours"] is not None
            else "-"
        )
        posted_str = "yes" if r["freshness"]["posted_date_readable"] else "no"
        lines.append(
            f"{r['id'][:20]:<20} | {r['verdict'][:18]:<18} | {r['discovery']['best_method'][:13]:<13} | "
            f"{r['discovery']['links_found']:>5} | {age_str:>9} | {posted_str:<6} | {r['recommendation']}"
        )
    lines.append("-" * 124)

    usable = [r["id"] for r in results if r["verdict"] in ("OPEN", "SLOW", "JS-ONLY") and r["discovery"]["links_found"] > 0]
    failing = [f"{r['id']} ({r['verdict']})" for r in results if r["verdict"] in ("CHALLENGE/BLOCKED", "ERROR", "ROBOTS-DISALLOWED") or r["discovery"]["links_found"] == 0]
    freshest = sorted(
        [r for r in results if r["freshness"]["newest_age_hours"] is not None],
        key=lambda x: x["freshness"]["newest_age_hours"],
    )[:5]
    blocked_with_links = sum(
        1 for r in results if r["verdict"] == "CHALLENGE/BLOCKED" and r["discovery"]["links_found"] > 0
    )

    lines.append("")
    lines.append("Summary:")
    lines.append(f"1. Total sources checked: {len(results)} | Usable sources with links: {len(usable)} ({', '.join(usable[:8]) or 'none'}).")
    lines.append(f"2. Failing or empty sources ({len(failing)}): {', '.join(failing[:10]) or 'none'}.")
    lines.append(
        "3. Freshest sources (newest item age in hours): "
        + (", ".join(f"{r['id']} ({r['freshness']['newest_age_hours']}h)" for r in freshest) or "none detected via sitemap/feed")
        + "."
    )
    lines.append(
        f"4. Posted dates readable on detail pages: {sum(1 for r in results if r['freshness']['posted_date_readable'])}/{len(results)} sources."
    )
    lines.append(f"5. Sources marked blocked but with links found: {blocked_with_links}")

    lines.append("\n=== Per-Source Details ===")
    for r in results:
        reach = r["reachability"]
        disc = r["discovery"]
        rob = r["robots"]
        anat = r.get("page_anatomy") or {}
        lines.append(f"\n[{r['id']}] {r['name']} ({r['url']}) {'[DISABLED]' if not r['enabled'] else ''}")
        lines.append(
            f"  Reachability : HTTP {reach['http_status']} | browser={reach['browser_status']} ({reach['browser_step']}) | "
            f"{reach['elapsed_ms']}ms | {reach['bytes']}B | method={reach['method']} | server={reach['server'] or '-'} | err={reach['error'] or 'none'}"
        )
        if disc["plain_raw_anchors"] == 0:
            lines.append(
                f"  Page anatomy : visible_text={anat.get('visible_text_len', 0)} chars | "
                f"script_bytes={anat.get('script_bytes', 0)} | has_json_blobs={anat.get('has_json_blobs')} | "
                f"title={anat.get('title')!r} | preview={anat.get('visible_preview')!r}"
            )
        lines.append(f"  Blocking     : {', '.join(r['blocking_signals']) or 'none'} -> Verdict={r['verdict']}")
        lines.append(
            f"  robots.txt   : listing_allowed={rob['listing_allowed']} | detail_allowed={rob['detail_allowed']} | "
            f"crawl_delay={rob['crawl_delay']} | sitemaps={len(rob['sitemaps'])}"
        )
        lines.append(
            f"  Discovery    : best={disc['best_method']} ({disc['links_found']}) | "
            f"plain={disc['plain_matched']}/{disc['plain_raw_anchors']} | "
            f"browser={disc['browser_matched']}/{disc['browser_raw_anchors']} | "
            f"json={disc['json_matched']} | sitemap={disc['sitemap_matched']} | feed={disc['feed_matched']}"
        )
        if disc.get("sitemap_details"):
            lines.append(
                "    sitemaps   : "
                + " | ".join(f"{s['url']} ({s['matched']} matched, lastmod={s['newest_lastmod']})" for s in disc["sitemap_details"])
            )
        for label, samples in (
            ("plain samples", disc["plain_samples"]),
            ("browser samples", disc["browser_samples"]),
            ("json samples", disc["json_samples"]),
        ):
            if samples:
                lines.append(f"    {label}: " + " | ".join(samples))
        for dt in r["detail_tests"]:
            lines.append(
                f"  Detail test  : {dt['url']} | jsonld_JobPosting={dt['has_jsonld_jobposting']} | "
                f"parsed={json.dumps(dt['parsed_values'], ensure_ascii=False)} | raw_dates={dt['raw_date_snippets']}"
            )
        lines.append(f"  Recommend    : {r['recommendation']}")

    return "\n".join(lines) + "\n"


def _order_sources(sources: list[dict[str, Any]]) -> list[dict[str, Any]]:
    rank = {sid: idx for idx, sid in enumerate(PRIORITY_ORDER)}
    return sorted(sources, key=lambda s: (rank.get(s.get("id", ""), 999), s.get("id", "")))


def main() -> None:
    parser = argparse.ArgumentParser(description="Read-only JobsGhar newsroom source diagnostic.")
    parser.add_argument("--only", default="", help="Comma-separated source IDs to check (default: all).")
    parser.add_argument("--extra-urls", default="", help="Comma-separated extra URLs to check.")
    parser.add_argument("--out-report", default="source-check-report.txt", help="Output text report path.")
    parser.add_argument("--out-json", default="source-check.json", help="Output JSON report path.")
    args = parser.parse_args()

    cfg = scout.load_sources_config()
    sources = _order_sources(list(cfg.get("sources", [])))

    only_ids = {s.strip().lower() for s in args.only.split(",") if s.strip()}
    if only_ids:
        sources = [s for s in sources if s.get("id", "").lower() in only_ids]

    for idx, raw_url in enumerate([u.strip() for u in args.extra_urls.split(",") if u.strip()], start=1):
        host = urlparse(raw_url).netloc or f"extra-{idx}"
        sources.append(
            {
                "id": f"extra-{idx}-{re.sub(r'[^a-z0-9]+', '-', host.lower()).strip('-')}",
                "name": f"Extra URL ({host})",
                "enabled": True,
                "type": "job",
                "tier": 2,
                "url": raw_url,
                "url_include_patterns": ["/job", "/jobs", "/career", "/vacancy", "/notice"],
            }
        )

    timeout = float(os.getenv("AGENT_HTTP_TIMEOUT_SEC", "15"))
    fetcher = scout._ResilientFetcher(timeout=timeout)
    results: list[dict[str, Any]] = []
    try:
        for src in sources:
            print(f"Checking {src.get('id')} ({src.get('url')}) ...", flush=True)
            results.append(_check_single_source(fetcher, src, timeout=timeout))
    finally:
        fetcher.close()

    report_text = format_report(results)
    print("\n" + report_text)
    Path(args.out_report).write_text(report_text, encoding="utf-8")
    Path(args.out_json).write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()

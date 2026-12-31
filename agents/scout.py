"""Scout agent: per-source multi-tier crawler with curl_cffi, JSON-LD, sitemap fallback, and detail extraction."""

from __future__ import annotations

import hashlib
import json
import os
import re
import time
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urljoin, urlparse

import httpx
import yaml
from bs4 import BeautifulSoup

from config import (
    AGENTS_DIR,
    BLOG_CATEGORIES,
    ScoutItem,
    SourceRunStat,
    ad_to_bs_iso,
    classify_work_type,
    extract_tender_location,
    normalize_blog_category,
    normalize_experience_level,
    normalize_job_category,
    normalize_job_type,
    normalize_nepal_location,
    normalize_tender_category,
    normalize_url,
    slugify,
    today_nepal_ad,
)
from dateparse import extract_deadline, extract_posted_date, normalize_ad_or_bs_date

try:
    from curl_cffi import requests as curl_requests  # type: ignore

    HAS_CURL_CFFI = True
except Exception:
    curl_requests = None
    HAS_CURL_CFFI = False

SOURCES_PATH = AGENTS_DIR / "sources.yaml"
REFERENCES_DIR = AGENTS_DIR / "references"
AUTO_REFERENCES_DIR = REFERENCES_DIR / "auto"
BLOG_SOURCE_DOMAINS_PATH = AGENTS_DIR / "blog_source_domains.txt"
BLOG_SOURCE_LINKS_PATH = AGENTS_DIR / "blog_source_links.txt"
BLOG_MIN_SOURCE_CHARS = 1500
DEFAULT_OFFICIAL_BLOG_DOMAINS = {
    "gov.np",
    "dofe.gov.np",
    "psc.gov.np",
    "ppmo.gov.np",
    "ird.gov.np",
    "nrb.org.np",
    "lawcommission.gov.np",
    "giwmscdnone.gov.np",
    "ilo.org",
}

BROWSER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9,ne;q=0.8",
}

AD_DATE_RE = re.compile(r"\b(202[5-9]|203[0-5])[-/.](\d{1,2})[-/.](\d{1,2})\b")
BS_DATE_RE = re.compile(r"\b(208[2-9]|209[0-5])[-/.](\d{1,2})[-/.](\d{1,2})\b")
MONTH_DATE_RE = re.compile(
    r"\b(?:(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|"
    r"Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2}),?\s+(202[5-9]|203[0-5])"
    r"|(\d{1,2})\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|"
    r"Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?),?\s+(202[5-9]|203[0-5]))\b",
    re.I,
)
RELATIVE_DAYS_RE = re.compile(
    r"\b(\d{1,3})\s+days?\s+(?:left|remaining|from\s+now|to\s+apply)\b", re.I
)
RELATIVE_WEEKS_RE = re.compile(
    r"\b(\d{1,2})\s+weeks?\s+(?:left|remaining|from\s+now)\b", re.I
)
RELATIVE_MONTHS_RE = re.compile(
    r"\b(\d{1,2})\s+months?\s+(?:left|remaining|from\s+now)\b", re.I
)
EXPIRES_TODAY_RE = re.compile(
    r"\b(?:expires?\s+today|last\s+day\s+today|closing\s+today|today\s+is\s+the\s+last\s+day)\b",
    re.I,
)
IFB_RE = re.compile(r"\b((?:IFB|NCB|ICB|PSC|ADV|CONTRACT)[\s:/#-]*[A-Z0-9/-]{3,32})\b", re.I)
_SAL_NUM = r"(?:\d+(?:\.\d+)?\s*(?:k|lakh|lakhs|lac|lacs)\b|\d{1,3}(?:,\d{2,3})+|\d{4,7})"
SALARY_RE = re.compile(
    rf"\b(?:NPR|NRs\.?|Rs\.?)\s*{_SAL_NUM}"
    rf"(?:\s*(?:[-–—]|\bto\b)\s*(?:(?:NPR|NRs\.?|Rs\.?)\s*)?{_SAL_NUM})?"
    rf"(?:\s*(?:/|per)\s*(?:month|mo|annum|year|yr|day))?",
    re.I,
)


def _extract_salary(text: str) -> str:
    """Extract a realistic Nepal salary figure or range (e.g. 'Nrs. 20K-25K', 'NPR 40,000 - 60,000')."""
    for m in SALARY_RE.finditer(text or ""):
        raw = " ".join(m.group(0).split()).strip(" ,.;:")
        # Validate the first numeric token is a realistic salary amount
        num_m = re.search(r"(\d+(?:,\d+)*(?:\.\d+)?)\s*(k|lakh|lakhs|lac|lacs)?", raw, re.I)
        if not num_m:
            continue
        try:
            val = float(num_m.group(1).replace(",", ""))
        except ValueError:
            continue
        unit = (num_m.group(2) or "").lower()
        if unit == "k" and val < 5:
            continue
        if unit in ("lakh", "lakhs", "lac", "lacs") and val < 0.1:
            continue
        if not unit and val < 1000:
            continue
        return raw[:80]
    return ""

MONTH_MAP = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
}

# Generic nav/utility paths that are never individual listings
GLOBAL_EXCLUDE_SUBSTRINGS = (
    "javascript:", "mailto:", "tel:",
    "/login", "/signin", "/sign-in", "/register", "/signup",
    "/sign-up", "/forgot-password", "/privacy", "/terms", "/cookie", "/contact",
    "/about-us", "/faq", "/pricing", "/advertise",
)
# Matched against the URL's HOST (not the whole URL). The old check used the substring "x.com",
# which also matched hosts such as "box.com" or "linux.com".
SOCIAL_HOSTS = (
    "facebook.com", "twitter.com", "x.com", "linkedin.com", "instagram.com", "youtube.com",
    "tiktok.com", "play.google.com", "apps.apple.com", "t.me", "wa.me", "whatsapp.com",
)

# A real vacancy / tender page contains at least two of these words
LISTING_SIGNALS = (
    "apply", "deadline", "qualification", "vacancy", "vacancies", "responsibilit", "experience",
    "salary", "closing", "bid", "tender", "notice", "eligib", "requirement", "दरखास्त", "योग्यता",
    "बोलपत्र", "सूचना", "विज्ञापन",
)


def _is_social_host(url: str) -> bool:
    host = urlparse(url).netloc.lower().split(":")[0]
    return any(host == h or host.endswith("." + h) for h in SOCIAL_HOSTS)


def looks_like_listing(text: str, min_hits: int = 2) -> bool:
    """Cheap deterministic guard so category/blog/profile pages are not turned into drafts."""
    low = (text or "").lower()
    hits = sum(1 for w in LISTING_SIGNALS if w in low)
    return hits >= min_hits and len(low) >= 200


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def load_sources_config(path: Path = SOURCES_PATH) -> dict[str, Any]:
    with open(path, "r", encoding="utf-8") as fh:
        return yaml.safe_load(fh) or {}


def _extract_deadlines(text: str) -> tuple[str, str | None]:
    """Deadline (AD ISO) + optional BS date. Label-aware: ignores 'Posted' dates (see dateparse.py)."""
    res = extract_deadline(text, today=today_nepal_ad())
    return res.deadline_ad, res.deadline_bs


# ----------------------------------------------------------------------------------------------
# Title / employer / type heuristics (added after the first live GitHub run showed portal listings
# with titles like "about company" or "Job Sewa - The Easiest Way...", employer "Log In", and
# tenders/RFPs posted on job portals being filed as jobs)
# ----------------------------------------------------------------------------------------------
GENERIC_TITLES = (
    "about company", "about us", "log in", "login", "sign in", "home", "job detail", "job details",
    "detail", "details", "jobs", "job", "search", "vacancy", "vacancies", "career", "careers",
    "apply now", "apply", "job sewa", "easiest way to get your new job", "find jobs",
    "latest jobs", "job listing", "view detail", "view details", "image", "company image", "company logo",
)
GENERIC_ORGS = (
    "log in", "login", "sign in", "about company", "about us", "view profile", "view all jobs",
    "visit", "follow", "apply now", "share", "report", "save", "nepal employer", "employer",
    "company", "detail", "details", "job detail", "job details", "vacancy detail", "view detail",
    "home", "jobs", "search", "career", "careers", "unknown", "n/a", "confidential",
    "image", "company image", "company logo",
)
PORTAL_NAME_SUBSTRINGS = (
    "jobsnepal", "jobs nepal", "kantipurjob", "kantipur job", "merojob", "mero job",
    "kumarijob", "kumari job", "ramrojob", "ramro job", "merorojgari", "mero rojgari",
    "rollingnexus", "rolling nexus", "necojobs", "neco jobs", "rojgarisanjal", "rojgari sanjal",
    "jobejee", "jobsghar", "linkedin", "facebook", "post at ", "twitter", "instagram",
    "nepal e-gp", "public procurement", "bolpatra",
)
_UUID_SLUG_RE = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.I)
_COMPANY_SUFFIX_RE = re.compile(
    r"\b(?:pvt\.?\s*ltd\.?|private\s+limited|p\.?\s*ltd\.?|limited|ltd\.?|inc\.?|llc|corp\.?|corporation)\s*$",
    re.I,
)
TENDER_TITLE_RE = re.compile(
    r"(\btender\b|\bsealed\s+quotations?\b|\bquotations?\b|invitation\s+for\s+(?:bids?|quotations?|proposals?|"
    r"expressions?\s+of\s+interest)|expressions?\s+of\s+interest|\bEOI\b|\bRFP\b|\bRFQ\b|"
    r"request\s+for\s+(?:proposals?|quotations?)|call\s+for\s+(?:\w+\s+){0,2}(?:proposals?|quotations?|bids?|tenders?)|"
    r"terms\s+of\s+reference|\bTOR\b|bid\s+(?:notice|invitation|document)|"
    r"consultancy\s+services?|(?:hiring|selection|procurement)\s+of\s+(?:a\s+|an\s+)?"
    r"(?:national\s+|individual\s+)?consult(?:ant|ants|ing\s+firm|ancy\s+firm)|"
    r"बोलपत्र|कोटेशन|निविदा|प्रस्ताव\s*आह्वान|प्रस्ताव\s*आव्हान)",
    re.I,
)
_UI_LINE_WORDS = (
    "apply", "share", "save", "login", "log in", "sign", "view", "follow", "report", "email", "www.",
    "http", "days", "posted", "deadline", "closing", "vacancy", "vacancies", "salary", "location",
    "experience", "qualification", "education", "job type", "category", "level", "openings",
)


def _norm_cmp(s: str) -> str:
    return re.sub(r"[^a-z0-9\u0900-\u097f]+", " ", (s or "").lower()).strip()


def _clean_title(t: str) -> str:
    t = " ".join((t or "").split())
    # "Accountant | MeroJob" / "Accountant - Jobs in Nepal" -> keep the first segment only for <title> style strings
    return t.strip(" -–|:")


def _is_generic_title(t: str) -> bool:
    low = t.lower().strip(" -–|:.")
    if len(low) < 4:
        return True
    if _UUID_SLUG_RE.match(low):
        return True
    if low in GENERIC_TITLES:
        return True
    if any(p in low for p in PORTAL_NAME_SUBSTRINGS):
        return True
    return any(g in low for g in ("easiest way to get", "job sewa —", "job sewa -", "sign in to", "log in to"))


def _looks_like_company_name(t: str) -> bool:
    return bool(_COMPANY_SUFFIX_RE.search((t or "").strip()))


def _slug_of(url: str) -> str:
    seg = urlparse(url).path.strip("/").rsplit("/", 1)[-1]
    seg = re.sub(r"^\d+-", "", seg)      # kumarijob: 78597-mern-stack-developer
    seg = re.sub(r"-\d+$", "", seg)      # merojob: account-executive-111
    return seg


def slug_title(url: str) -> str:
    raw = _slug_of(url)
    if _UUID_SLUG_RE.match(raw):
        return ""
    return re.sub(r"[-_]+", " ", raw).strip().title()


def pick_title(candidates: list[str], url: str, exclude_org: str = "") -> str:
    """
    First candidate that is not generic, not a company name, not equal to exclude_org, and
    (when ASCII and URL slug is not a UUID) shares at least one word with the URL slug.
    Falls back to a title built from the URL slug (or empty string for UUID URLs).
    """
    raw_slug = _slug_of(url)
    is_uuid = bool(_UUID_SLUG_RE.match(raw_slug))
    slug_tokens = [] if is_uuid else [t for t in re.split(r"[-_]+", raw_slug.lower()) if len(t) > 2]
    org_norm = _norm_cmp(exclude_org)
    for raw in candidates:
        c = _clean_title(raw)
        if not c or _is_generic_title(c) or _looks_like_company_name(c):
            continue
        if org_norm and _norm_cmp(c) == org_norm:
            continue
        if c.isascii() and len(slug_tokens) >= 2:
            ctoks = re.findall(r"[a-z0-9]+", c.lower())
            if not any(tok[:4] == ct[:4] for tok in slug_tokens for ct in ctoks):
                continue
        return c[:180]
    return slug_title(url)[:180] or ("" if is_uuid else "Vacancy")


def classify_type(title: str, default: str) -> str:
    """Tenders / RFPs / quotations posted on JOB portals are tenders, not jobs (title-only check)."""
    if default == "job" and TENDER_TITLE_RE.search(title or ""):
        return "tender"
    return default


def _usable_org(name: str, page_url: str = "") -> bool:
    n = " ".join((name or "").split()).strip(" -–|:.")
    if not (3 <= len(n) <= 100):
        return False
    low = n.lower()
    if low in GENERIC_ORGS:
        return False
    if low.startswith(("log in", "sign in", "detail", "view ", "apply ", "post at ")):
        return False
    if any(p in low for p in PORTAL_NAME_SUBSTRINGS):
        return False
    if page_url:
        host_base = urlparse(page_url).netloc.lower().replace("www.", "").split(".")[0]
        if host_base and len(host_base) >= 4 and re.sub(r"[^a-z0-9]+", "", low) in (
            host_base,
            f"{host_base}com",
            f"{host_base}comnp",
        ):
            return False
    return True


def _org_slug_from_href(href: str) -> str:
    """/employer/safa-tarkari-pvt-ltd/jobs -> 'Safa Tarkari Pvt Ltd' (empty for numeric-only ids)."""
    parts = [p for p in urlparse(href).path.split("/") if p]
    for i, part in enumerate(parts):
        if part.lower() in ("employer", "company", "organization", "organisation", "companies") and i + 1 < len(parts):
            seg = parts[i + 1]
            if re.fullmatch(r"\d+", seg):
                return ""
            seg = re.sub(r"-?\d+$", "", seg)
            return re.sub(r"[-_]+", " ", seg).strip().title()
    return ""


def _org_from_links(soup: BeautifulSoup, page_url: str) -> str:
    """Employer name from same-site employer/company/organization links (ignoring LinkedIn/Facebook/external links)."""
    for a in soup.select(
        "a[href*='/employer/'], a[href*='/company/'], a[href*='/organization/'], "
        "a[href*='/organisation/'], a[href*='/companies/']"
    )[:12]:
        href = (a.get("href") or "").strip()
        if not href:
            continue
        full_href = urljoin(page_url, href)
        if _is_social_host(full_href) or not _same_site(page_url, full_href):
            continue
        text = " ".join(a.get_text(" ", strip=True).split())
        img = a.find("img")
        alt = (img.get("alt") or "").strip() if img else ""
        for cand in (text, alt, (a.get("title") or "").strip()):
            if _usable_org(cand, page_url=page_url) and not cand.endswith(("...", "…")):
                return " ".join(cand.split())
        slug = _org_slug_from_href(full_href)
        if _usable_org(slug, page_url=page_url):
            return slug
    return ""


def _org_from_text(text: str, page_url: str = "") -> str:
    """JobsNepal-style pages print the employer on the line right after 'Apply before <date>'."""
    lines = [ln.strip() for ln in (text or "").splitlines() if ln.strip()]
    for i, ln in enumerate(lines[:60]):
        if re.match(r"(?i)^(apply\s+before|deadline|closing\s+date|job\s+posted\s+on)\b", ln) and i + 1 < len(lines):
            for nxt in lines[i + 1: i + 3]:
                low = nxt.lower()
                if (
                    3 <= len(nxt) <= 80
                    and not any(w in low for w in _UI_LINE_WORDS)
                    and not re.search(r"\d{4}", nxt)
                    and _usable_org(nxt, page_url=page_url)
                ):
                    return nxt
    return ""


class _ResilientFetcher:
    """HTTP fetcher using curl_cffi browser impersonation when available, with httpx fallback."""

    def __init__(self, timeout: float = 10.0):
        self.timeout = timeout
        self._curl_session = (
            curl_requests.Session(impersonate="chrome") if HAS_CURL_CFFI else None
        )
        self._httpx_client = httpx.Client(
            headers=BROWSER_HEADERS, timeout=timeout, follow_redirects=True
        )
        self._pw = None
        self._browser = None

    def _render(self, url: str) -> tuple[int, str, str | None]:
        """Load a JavaScript-only page (e-GP, Lok Sewa, SPA portals) in headless Chromium."""
        try:
            if self._pw is None:
                from playwright.sync_api import sync_playwright  # type: ignore

                self._pw = sync_playwright().start()
                self._browser = self._pw.chromium.launch()
            page = self._browser.new_page(
                user_agent=BROWSER_HEADERS["User-Agent"], locale="en-US", viewport={"width": 1366, "height": 900}
            )
            try:
                resp = page.goto(url, wait_until="networkidle", timeout=int(self.timeout * 2000))
                page.wait_for_timeout(1500)
                # scroll once so lazy lists load
                page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
                page.wait_for_timeout(800)
                html = page.content()
                return (resp.status if resp else 200), html, None
            finally:
                page.close()
        except ImportError:
            return 0, "", "Playwright not installed (pip install playwright && playwright install chromium)"
        except Exception as exc:  # timeouts, navigation errors
            return 0, "", f"Render failed: {type(exc).__name__}: {str(exc)[:100]}"

    def get(self, url: str, render: bool = False) -> tuple[int, str, str | None]:
        """Return (http_status, text, error_message). render=True uses a real headless browser."""
        if render:
            status, text, err = self._render(url)
            if text:
                return status, text, err
            # browser unavailable/failed -> fall through to the plain request so we still get something
        last_err: str | None = None

        if self._curl_session is not None:
            for attempt in range(2):
                try:
                    resp = self._curl_session.get(
                        url,
                        timeout=self.timeout,
                        allow_redirects=True,
                        headers={"Accept-Language": "en-US,en;q=0.9,ne;q=0.8"},
                    )
                    code = int(resp.status_code)
                    if code == 200 and resp.text:
                        return code, resp.text, None
                    last_err = f"HTTP {code}"
                    if code in (403, 429, 520, 521, 522, 523, 524):
                        time.sleep(0.5 * (attempt + 1))
                        continue
                    return code, resp.text or "", last_err
                except Exception as exc:
                    last_err = f"{type(exc).__name__}: {str(exc)[:110]}"
                    if "timed out" in last_err.lower() or "timeout" in last_err.lower():
                        return 0, "", last_err
                    time.sleep(0.4)

        try:
            resp = self._httpx_client.get(url)
            code = int(resp.status_code)
            if code == 200 and resp.text:
                return code, resp.text, None
            last_err = f"HTTP {code}"
            return code, resp.text or "", last_err
        except Exception as exc:
            last_err = f"{type(exc).__name__}: {str(exc)[:110]}"

        return 0, "", last_err or "Request failed"

    def close(self) -> None:
        try:
            if self._browser is not None:
                self._browser.close()
            if self._pw is not None:
                self._pw.stop()
        except Exception:
            pass
        try:
            self._httpx_client.close()
        except Exception:
            pass
        if self._curl_session is not None:
            try:
                self._curl_session.close()
            except Exception:
                pass


def _same_site(base_url: str, candidate_url: str) -> bool:
    b_host = urlparse(base_url).netloc.lower().replace("www.", "")
    c_host = urlparse(candidate_url).netloc.lower().replace("www.", "")
    if not b_host or not c_host:
        return False
    return c_host == b_host or c_host.endswith("." + b_host)


def _url_matches_source(url: str, src: dict[str, Any]) -> bool:
    lower = url.lower()
    if not lower.startswith(("http://", "https://")):
        return False
    if _is_social_host(url):
        return False
    if not _same_site(src["url"], url):
        return False
    if any(bad in lower for bad in GLOBAL_EXCLUDE_SUBSTRINGS):
        return False
    for exc in src.get("url_exclude_patterns") or []:
        if exc.lower() in lower:
            return False

    # Skip bare homepage
    parsed = urlparse(url)
    if parsed.path.strip("/") == "" and not parsed.query:
        return False

    include_regex = src.get("url_include_regex")
    if include_regex:
        try:
            if re.search(include_regex, url, re.I):
                return True
        except re.error:
            pass
        # If regex was explicitly configured and didn't match, still check include_patterns if present
        patterns = src.get("url_include_patterns") or []
        if not patterns:
            return False
        return any(p.lower() in lower for p in patterns)

    patterns = src.get("url_include_patterns") or []
    if patterns:
        return any(p.lower() in lower for p in patterns)

    return True


def _extract_jsonld_candidates(html: str, base_url: str, src: dict[str, Any]) -> list[tuple[str, str, dict[str, Any]]]:
    """Extract (url, title, jsonld_obj) from embedded JobPosting or ItemList JSON-LD."""
    soup = BeautifulSoup(html, "lxml")
    found: list[tuple[str, str, dict[str, Any]]] = []
    for script in soup.find_all("script", type="application/ld+json"):
        raw = (script.string or "").strip()
        if not raw:
            continue
        try:
            data = json.loads(raw)
        except Exception:
            continue

        queue: list[Any] = data if isinstance(data, list) else [data]
        while queue:
            obj = queue.pop(0)
            if not isinstance(obj, dict):
                continue
            if "@graph" in obj and isinstance(obj["@graph"], list):
                queue.extend(obj["@graph"])
            otype = obj.get("@type")
            if otype == "JobPosting":
                url = str(obj.get("url") or obj.get("sameAs") or "").strip()
                title = str(obj.get("title") or "").strip()
                if url:
                    full_url = urljoin(base_url, url)
                    found.append((full_url, title or "Job Vacancy", obj))
            elif otype == "ItemList" and isinstance(obj.get("itemListElement"), list):
                for el in obj["itemListElement"]:
                    if not isinstance(el, dict):
                        continue
                    item = el.get("item") if isinstance(el.get("item"), dict) else el
                    url = str(item.get("url") or el.get("url") or "").strip()
                    title = str(item.get("name") or item.get("title") or "").strip()
                    if url:
                        full_url = urljoin(base_url, url)
                        if _url_matches_source(full_url, src):
                            found.append((full_url, title or full_url.rsplit("/", 1)[-1], item))
    return found


def _extract_sitemap_candidates(
    fetcher: _ResilientFetcher,
    sitemap_url: str,
    src: dict[str, Any],
    limit: int = 8,
) -> list[tuple[str, str]]:
    """Fetch sitemap.xml (or up to 3 child sitemaps), sorting entries newest lastmod first."""
    status, xml_text, _ = fetcher.get(sitemap_url)
    if status != 200 or not xml_text or "<" not in xml_text:
        return []

    dated_urls: list[tuple[str, str]] = []  # (lastmod_sort_key, url)
    sub_sitemaps: list[tuple[str, str]] = []  # (lastmod_sort_key, url)

    def _parse_urlset_or_index(raw_xml: str) -> None:
        try:
            root = ET.fromstring(raw_xml.encode("utf-8", errors="ignore"))
            tag = root.tag.rsplit("}", 1)[-1].lower()
            if tag == "sitemapindex":
                for sm in root:
                    loc = (sm.findtext("{*}loc") or "").strip()
                    lm = (sm.findtext("{*}lastmod") or "").strip()
                    if loc:
                        sub_sitemaps.append((lm, loc))
                return
            if tag == "urlset":
                for u_el in root:
                    loc = (u_el.findtext("{*}loc") or "").strip()
                    lm = (u_el.findtext("{*}lastmod") or "").strip()
                    if loc:
                        dated_urls.append((lm, loc))
                return
            for elem in root.iter():
                if elem.tag.rsplit("}", 1)[-1].lower() == "loc" and elem.text:
                    loc = elem.text.strip()
                    if loc.endswith(".xml") or "sitemap" in loc.lower():
                        sub_sitemaps.append(("", loc))
                    else:
                        dated_urls.append(("", loc))
        except ET.ParseError:
            for loc in re.findall(r"<loc>\s*(https?://[^<\s]+)\s*</loc>", raw_xml, re.I):
                if loc.endswith(".xml") or "sitemap" in loc.lower():
                    sub_sitemaps.append(("", loc))
                else:
                    dated_urls.append(("", loc))

    _parse_urlset_or_index(xml_text)

    if not dated_urls and sub_sitemaps:
        sub_sitemaps.sort(key=lambda pair: pair[0], reverse=True)
        preferred = [s for s in sub_sitemaps if any(k in s[1].lower() for k in ("job", "vacanc", "post", "tender", "notice"))]
        targets = preferred[:3] if preferred else sub_sitemaps[:3]
        for _, target_sub in targets:
            s_status, s_xml, _ = fetcher.get(target_sub)
            if s_status == 200 and s_xml:
                _parse_urlset_or_index(s_xml)

    # Sort newest lastmod first (preserving original order for undated URLs)
    if any(lm for lm, _ in dated_urls):
        dated_urls.sort(key=lambda pair: pair[0], reverse=True)

    matched: list[tuple[str, str]] = []
    seen: set[str] = set()
    for _, u in dated_urls:
        if u in seen:
            continue
        if _url_matches_source(u, src):
            seen.add(u)
            slug_part = urlparse(u).path.strip("/").rsplit("/", 1)[-1]
            inferred_title = re.sub(r"[-_]+", " ", re.sub(r"-\d+$", "", slug_part)).strip().title()
            matched.append((u, inferred_title or src["name"]))
            if len(matched) >= limit:
                break
    return matched


_NOISE_SELECTORS = (
    "script, style, noscript, nav, footer, header, aside, "
    "[class*='sidebar'], [id*='sidebar'], [class*='related-job'], [class*='similar-job'], "
    "[class*='recommended-job'], [class*='pagination'], .pager, .breadcrumb, .share-buttons"
)
_VACANCY_COUNT_RE = re.compile(
    r"(?:no\.?\s*of\s*vacanc(?:y|ies)|openings?|positions?|vacancy\s*count)\s*[:\-–]?\s*(\d{1,3})",
    re.I,
)
_EDUCATION_RE = re.compile(
    r"(?:education(?:\s+level)?|qualification|academic\s+qualification)\s*[:\-–]\s*([^\n]{3,90})",
    re.I,
)


_BLOCK_TAGS = frozenset({
    "p", "div", "section", "article", "blockquote", "dl", "dt", "dd",
    "table", "thead", "tbody", "tfoot", "ul", "ol", "pre", "figure", "figcaption", "hr",
})
_HEADING_TAGS = frozenset({"h1", "h2", "h3", "h4", "h5", "h6"})
_SKIP_TAGS = frozenset({"script", "style", "noscript", "template", "svg"})


def _html_to_markdown(node: Any, base_url: str = "") -> str:
    """
    Convert an HTML detail container into clean structured Markdown while preserving ALL
    visible text in exact document order (including text inside div, span, br, dd, dt, etc.),
    preserving clickable [label](url) links, and keeping repeated list items intact.
    """
    if node is None:
        return ""
    from bs4 import Comment, NavigableString, Tag

    lines: list[str] = []
    inline_buf: list[str] = []

    def _format_anchor(a_tag: Tag) -> str:
        txt = " ".join(a_tag.get_text(" ", strip=True).split())
        href = (a_tag.get("href") or "").strip()
        if not txt:
            return ""
        if not href or href.startswith(("#", "javascript:", "tel:")):
            return txt
        low_href = href.lower()
        if any(s in low_href for s in ("facebook.com/sharer", "twitter.com/intent", "linkedin.com/share")):
            return ""
        abs_url = href if low_href.startswith("mailto:") else (urljoin(base_url, href) if base_url else href)
        return f"[{txt}]({abs_url})"

    def flush_inline() -> None:
        if not inline_buf:
            return
        text = " ".join("".join(inline_buf).split())
        inline_buf.clear()
        if text:
            lines.append(text)

    def walk(el: Any) -> None:
        if isinstance(el, Comment):
            return
        if isinstance(el, NavigableString):
            s = str(el)
            if s.strip():
                inline_buf.append(s if s.startswith((" ", "\n", "\t")) else f" {s}")
            return
        if not isinstance(el, Tag):
            return
        name = (el.name or "").lower()
        if name in _SKIP_TAGS:
            return
        if name == "br":
            flush_inline()
            return
        if name == "a":
            rendered = _format_anchor(el)
            if rendered:
                inline_buf.append(f" {rendered}")
            return
        if name in _HEADING_TAGS:
            flush_inline()
            txt = " ".join(el.get_text(" ", strip=True).split())
            if txt:
                lines.append(f"\n## {txt}")
            return
        if name == "li":
            flush_inline()
            nested_lists = el.find_all(["ul", "ol"], recursive=False)
            if nested_lists:
                direct_parts: list[str] = []
                for child in el.children:
                    if isinstance(child, Tag) and (child.name or "").lower() in ("ul", "ol"):
                        continue
                    if isinstance(child, Comment):
                        continue
                    if isinstance(child, Tag) and (child.name or "").lower() == "a":
                        t = _format_anchor(child)
                    elif isinstance(child, Tag):
                        # Preserve nested anchors inside inline tags
                        sub_parts: list[str] = []
                        for sub in child.descendants:
                            if isinstance(sub, Tag) and (sub.name or "").lower() == "a":
                                sub_parts.append(_format_anchor(sub))
                        t = " ".join(sub_parts) if sub_parts else child.get_text(" ", strip=True)
                    else:
                        t = str(child)
                    if t.strip():
                        direct_parts.append(t.strip())
                direct_txt = " ".join(" ".join(direct_parts).split())
                if direct_txt:
                    lines.append(f"- {direct_txt}")
                for nl in nested_lists:
                    walk(nl)
            else:
                saved = list(inline_buf)
                inline_buf.clear()
                for child in el.children:
                    walk(child)
                li_txt = " ".join("".join(inline_buf).split())
                inline_buf.clear()
                inline_buf.extend(saved)
                if li_txt:
                    lines.append(f"- {li_txt}")
            return
        if name == "tr":
            flush_inline()
            cells = [" ".join(c.get_text(" ", strip=True).split()) for c in el.find_all(["th", "td"], recursive=False)]
            cells = [c for c in cells if c]
            if len(cells) >= 2:
                lines.append(f"- **{cells[0]}**: {' — '.join(cells[1:])}")
            elif cells:
                lines.append(cells[0])
            return
        if name in _BLOCK_TAGS:
            flush_inline()
            for child in el.children:
                walk(child)
            flush_inline()
            return
        # Inline tags (span, strong, em, label, etc.)
        for child in el.children:
            walk(child)

    walk(node)
    flush_inline()
    if not lines:
        return re.sub(r"\n{3,}", "\n\n", node.get_text("\n", strip=True)).strip()
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()


def _extract_pdf_or_image_notice(url: str, fallback_text: str) -> dict[str, Any] | None:
    """When a notice URL itself is a PDF or image, run hybrid PDF/OCR and keep the file in document_links."""
    low = (url or "").lower().split("?")[0]
    ext = ""
    if low.endswith(".pdf"):
        ext = "pdf"
    elif low.endswith((".jpg", ".jpeg", ".png", ".webp")):
        ext = low.rsplit(".", 1)[-1]
    if not ext:
        return None
    try:
        from config import classify_apply_route, classify_issuer
        from metadata_extractor import extract_notice_metadata

        resp = httpx.get(url, headers=BROWSER_HEADERS, timeout=20.0, follow_redirects=True)
        if resp.status_code != 200 or not resp.content:
            return None
        tmp_dir = AGENTS_DIR / "tmp"
        tmp_dir.mkdir(parents=True, exist_ok=True)
        fname = f"notice_{hashlib.sha256(url.encode('utf-8')).hexdigest()[:12]}.{ext}"
        tmp_path = tmp_dir / fname
        tmp_path.write_bytes(resp.content)
        try:
            text = ""
            harvest = None
            if ext == "pdf":
                from pdf_extract import extract_pdf_hybrid

                pdf_res = extract_pdf_hybrid(tmp_path, page_url=url)
                text = pdf_res.text or ""
                harvest = pdf_res.harvest
            else:
                from ocr_notice import ocr_image_file

                ocr_res = ocr_image_file(tmp_path)
                text = ocr_res.text or ""
        finally:
            tmp_path.unlink(missing_ok=True)

        combined = (text or fallback_text or "").strip()
        if not combined:
            return None
        meta = extract_notice_metadata(title=fallback_text, raw_text=combined, html="", default_organization="")
        ad_dl, bs_dl = _extract_deadlines(combined)
        doc_entry = {
            "id": "L1",
            "label": url.rsplit("/", 1)[-1][:100] or f"Notice ({ext.upper()})",
            "url": url[:500],
            "kind": "document",
            "doc_type": "notice_pdf",
            "file_ext": ext,
            "source_origin": "notice_file",
            "access_note": "",
            "context": "",
        }
        docs = [doc_entry]
        if harvest and harvest.document_links:
            for d in harvest.document_links:
                dd = d.to_dict()
                if dd.get("url") != url:
                    docs.append(dd)
        app_email = meta.application_email or (harvest.emails[0] if harvest and harvest.emails else "")
        apply_u = (harvest.apply_url if harvest else "") or (f"mailto:{app_email}" if app_email else "")
        route, rank = classify_apply_route(
            apply_url=apply_u,
            application_email=app_email,
            text=combined,
        )
        return {
            "raw_text": combined[:20000],
            "source_text_truncated": "1" if len(combined) > 20000 else "",
            "deadline_ad": ad_dl,
            "deadline_bs": bs_dl or (ad_to_bs_iso(ad_dl) if ad_dl else None),
            "reference_number": meta.reference_number,
            "notice_number": meta.reference_number,
            "notice_subtype": meta.notice_subtype,
            "application_email": app_email,
            "closing_time": meta.closing_time,
            "issuing_organization": meta.issuing_organization,
            "issuer_type": classify_issuer(meta.issuing_organization, url, combined),
            "apply_url": apply_u,
            "apply_via_portal": "",
            "apply_route": route,
            "priority_rank": rank,
            "document_links": docs,
            "reference_links": [r.to_dict() for r in harvest.reference_links] if harvest else [],
            "harvested_links": [c.to_dict() for c in harvest.candidates] if harvest else [],
            "detail_fetched": "1",
        }
    except Exception:
        return None


def _extract_detail_page(
    fetcher: _ResilientFetcher,
    url: str,
    fallback_text: str,
    render: bool = False,
    detail_selector: str | None = None,
) -> dict[str, Any]:
    """
    Visit an individual job/tender detail page and extract structured factual detail in priority order:
    1) Direct PDF/image notice via hybrid PDF/OCR
    2) Embedded JSON-LD JobPosting
    3) Source-specific detail_container_selector from agents/sources.yaml
    4) Clean main-article HTML-to-Markdown fallback (chrome/sidebars stripped)
    """
    pdf_or_img = _extract_pdf_or_image_notice(url, fallback_text)
    if pdf_or_img is not None:
        return pdf_or_img

    status, html, _ = fetcher.get(url, render=render) if render else fetcher.get(url)
    if status != 200 or not html:
        ad_dl, bs_dl = _extract_deadlines(fallback_text)
        res: dict[str, Any] = {"raw_text": fallback_text}
        if ad_dl:
            res["deadline_ad"] = ad_dl
            res["deadline_bs"] = bs_dl or ad_to_bs_iso(ad_dl)
        elif bs_dl:
            res["deadline_bs"] = bs_dl
        return res

    soup = BeautifulSoup(html, "lxml")
    extracted: dict[str, Any] = {}
    title_candidates: list[str] = []

    # Priority 1: Embedded JSON-LD JobPosting
    for script in soup.find_all("script", type="application/ld+json"):
        try:
            data = json.loads(script.string or "{}")
            objs = data if isinstance(data, list) else [data]
            for obj in objs:
                if not isinstance(obj, dict):
                    continue
                if "@graph" in obj and isinstance(obj["@graph"], list):
                    objs.extend(obj["@graph"])
                if obj.get("@type") == "JobPosting":
                    if isinstance(obj.get("title"), str) and obj["title"].strip():
                        extracted["title"] = obj["title"].strip()
                        title_candidates.append(obj["title"].strip())
                    org = obj.get("hiringOrganization")
                    if isinstance(org, dict) and isinstance(org.get("name"), str) and org["name"].strip():
                        extracted["organization"] = org["name"].strip()
                    if isinstance(org, dict):
                        org_logo = org.get("logo")
                        if isinstance(org_logo, dict):
                            org_logo = org_logo.get("url")
                        if isinstance(org_logo, str) and org_logo.strip():
                            extracted["logo_hint"] = urljoin(url, org_logo.strip())
                    loc = obj.get("jobLocation")
                    if isinstance(loc, list) and loc:
                        loc = loc[0]
                    if isinstance(loc, dict):
                        addr = loc.get("address") or {}
                        if isinstance(addr, dict):
                            city = addr.get("addressLocality") or addr.get("addressRegion")
                            if isinstance(city, str) and city.strip():
                                extracted["location"] = city.strip()
                    emp = obj.get("employmentType")
                    if isinstance(emp, list) and emp:
                        emp = emp[0]
                    if isinstance(emp, str) and emp.strip():
                        extracted["job_type"] = emp.strip()
                    edu = obj.get("educationRequirements")
                    if isinstance(edu, dict):
                        edu = edu.get("credentialCategory") or edu.get("name")
                    if isinstance(edu, str) and edu.strip():
                        extracted["education"] = edu.strip()[:120]
                    exp_req = obj.get("experienceRequirements")
                    if isinstance(exp_req, dict):
                        months = exp_req.get("monthsOfExperience")
                        if months:
                            extracted["experience_level"] = f"{max(1, int(months) // 12)}+ years"
                    elif isinstance(exp_req, str) and exp_req.strip():
                        extracted["experience_level"] = exp_req.strip()[:80]
                    openings = obj.get("totalJobOpenings")
                    if openings is not None and str(openings).strip():
                        extracted["vacancy_count"] = str(openings).strip()[:20]
                    if isinstance(obj.get("datePosted"), str) and obj["datePosted"].strip():
                        dp_ad, _ = normalize_ad_or_bs_date(obj["datePosted"].strip()[:10])
                        if dp_ad and dp_ad <= today_nepal_ad().isoformat():
                            extracted["posted_at"] = dp_ad
                    if isinstance(obj.get("validThrough"), str) and obj["validThrough"].strip():
                        vt_ad, vt_bs = normalize_ad_or_bs_date(obj["validThrough"].strip()[:10])
                        if vt_ad:
                            extracted["deadline_ad"] = vt_ad
                        if vt_bs:
                            extracted["deadline_bs"] = vt_bs
                    if isinstance(obj.get("description"), str) and obj["description"].strip():
                        desc_soup = BeautifulSoup(obj["description"], "lxml")
                        extracted["jsonld_desc"] = _html_to_markdown(desc_soup)
        except Exception:
            continue

    og_title = soup.find("meta", property="og:title")
    og_title_val = re.split(r"\s+[|\-–—]\s+", str(og_title["content"]).strip())[0] if (og_title and og_title.get("content")) else ""
    doc_title_val = re.split(r"\s+[|\-–—]\s+", soup.title.string.strip())[0] if (soup.title and soup.title.string) else ""

    # Strip nav, sidebars, related/similar/recommended jobs, pagination, scripts BEFORE employer/title extraction
    for tag in soup.select(_NOISE_SELECTORS):
        tag.decompose()

    # Priority 2: Source-specific detail_container_selector (check each selector in order, skip tiny widgets < 250 chars)
    main_node = None
    if detail_selector:
        for sel in [s.strip() for s in detail_selector.split(",") if s.strip()]:
            candidate_node = soup.select_one(sel)
            if candidate_node is not None and len(candidate_node.get_text(" ", strip=True)) >= 250:
                main_node = candidate_node
                break
    # Priority 3: Main article / body clean fallback
    if main_node is None:
        for sel in ("main", "article", ".job-detail", ".job-details", ".job-description", "#job-detail", ".vacancy-detail", ".notice-detail", "#content", ".content"):
            candidate_node = soup.select_one(sel)
            if candidate_node is not None and len(candidate_node.get_text(" ", strip=True)) >= 200:
                main_node = candidate_node
                break
        if main_node is None:
            main_node = soup.body

    heading_scope = main_node if main_node is not None else soup
    for h in heading_scope.select(".job-title, [class*='job-title'], h1, h2")[:6]:
        h_txt = " ".join(h.get_text(" ", strip=True).split())
        if 4 <= len(h_txt) <= 180 and not _is_generic_title(h_txt):
            title_candidates.append(h_txt)
    if og_title_val and not _is_generic_title(og_title_val):
        title_candidates.append(og_title_val)
    if doc_title_val and not _is_generic_title(doc_title_val):
        title_candidates.append(doc_title_val)
    extracted["title_candidates"] = list(dict.fromkeys(title_candidates))
    if title_candidates and (not extracted.get("title") or _is_generic_title(str(extracted.get("title", "")))):
        extracted["title"] = title_candidates[0]

    # Employer logo & company name strictly from the job's own detail container / header (never sidebar/related links)
    org_scope = main_node if main_node is not None else soup
    header_scope = (
        org_scope.select_one(
            ".job-header, .job-detail-header, .vacancy-header, .company-header, .job-top, header"
        )
        or org_scope
    )
    if not extracted.get("logo_hint"):
        for img in header_scope.select(
            ".company-logo img, .employer-logo img, .org-logo img, img.company-logo, "
            "img[class*='company'], img[class*='employer'], [class*='company-logo'] img, "
            "[class*='employer-logo'] img"
        )[:3]:
            src = (img.get("data-src") or img.get("src") or "").strip()
            if src and not src.startswith("data:"):
                extracted["logo_hint"] = urljoin(url, src)
                break
    if extracted.get("organization") and not _usable_org(str(extracted["organization"]), page_url=url):
        extracted.pop("organization")
    if not extracted.get("organization"):
        for sel in (
            ".company-name", ".employer-name", ".org-name", "[class*='company-name']",
            "[class*='employer-name']",
        ):
            node = header_scope.select_one(sel)
            if node:
                name = " ".join(node.get_text(" ", strip=True).split())
                if _usable_org(name, page_url=url) and not name.endswith(("...", "…")):
                    extracted["organization"] = name
                    break
    if not extracted.get("organization"):
        link_org = _org_from_links(header_scope, url)
        if link_org:
            extracted["organization"] = link_org

    md_text = _html_to_markdown(main_node, base_url=url) if main_node else fallback_text
    plain_text = main_node.get_text("\n", strip=True) if main_node else fallback_text

    if extracted.get("jsonld_desc"):
        combined = f"{extracted['jsonld_desc']}\n\n{md_text}"
    else:
        combined = md_text or plain_text or fallback_text

    extracted["raw_text"] = combined[:20000]
    if len(combined) > 20000:
        extracted["source_text_truncated"] = "1"
    if not extracted.get("organization"):
        text_org = _org_from_text(plain_text or combined, page_url=url)
        if _usable_org(text_org, page_url=url):
            extracted["organization"] = text_org

    # Extract focused required-years hint (e.g. '3+ years of experience') for experience_level classification
    yr_m = re.search(
        r"(?:experience|minimum|at\s+least)[^.\n]{0,45}\b(\d{1,2}\s*(?:\+|-\s*\d+|\s*to\s*\d+)?\s*(?:years?|yrs?))\b"
        r"|\b(\d{1,2}\s*(?:\+|-\s*\d+|\s*to\s*\d+)?\s*(?:years?|yrs?))\s+(?:of\s+)?(?:relevant\s+|work\s+|professional\s+)?experience\b",
        combined,
        re.I,
    )
    if yr_m:
        extracted["years_hint"] = (yr_m.group(1) or yr_m.group(2) or "").strip()

    # Extract structured e-GP / tender table & Dates fields (District, Procurement Category, Closing Date)
    scope_for_tables = main_node if main_node is not None else soup
    for tr in scope_for_tables.find_all("tr"):
        cells = [
            " ".join(c.get_text(" ", strip=True).split())
            for c in tr.find_all(["th", "td"])
        ]
        if len(cells) >= 2:
            k_low = cells[0].lower().rstrip(": ")
            val = cells[1].strip()
            if not val:
                continue
            if not extracted.get("location") and any(w in k_low for w in ("district", "project location", "location", "place of", "address")):
                extracted["location"] = val[:120]
            if not extracted.get("procurement_category") and any(w in k_low for w in ("procurement category", "procurement type", "category of procurement", "nature of work")):
                extracted["procurement_category"] = val[:80]
            if not extracted.get("organization") and any(w in k_low for w in ("public entity", "procuring entity", "name of office", "organization")):
                if _usable_org(val, page_url=url):
                    extracted["organization"] = val[:140]
            if not extracted.get("deadline_ad") and any(w in k_low for w in ("bid submission", "closing date", "last date", "submission deadline", "dates")):
                t_ad, t_bs = normalize_ad_or_bs_date(val)
                if t_ad:
                    extracted["deadline_ad"] = t_ad
                if t_bs:
                    extracted["deadline_bs"] = t_bs

    # Extract notice/IFB number, salary, vacancy count, education hints
    ifb_m = IFB_RE.search(combined)
    if ifb_m:
        extracted["notice_number"] = ifb_m.group(1).strip()[:80]
    sal = _extract_salary(combined)
    if sal:
        extracted["salary"] = sal
    if not extracted.get("vacancy_count"):
        vac_m = _VACANCY_COUNT_RE.search(combined)
        if vac_m:
            extracted["vacancy_count"] = vac_m.group(1).strip()
    if not extracted.get("education"):
        edu_m = _EDUCATION_RE.search(combined)
        if edu_m:
            extracted["education"] = edu_m.group(1).strip()[:120]

    # Extract the notice's own posting / publication date (strictly from the notice detail text)
    if not extracted.get("posted_at"):
        notice_body = plain_text or combined
        if notice_body:
            p_ad, _ = extract_posted_date(notice_body, today=today_nepal_ad())
            if p_ad:
                extracted["posted_at"] = p_ad

    # Extract deadlines from both detail text and listing card fallback
    ad_dl, bs_dl = _extract_deadlines(plain_text or combined)
    if not ad_dl:
        ad_dl, bs_dl_fb = _extract_deadlines(fallback_text)
        bs_dl = bs_dl or bs_dl_fb
    if ad_dl and not extracted.get("deadline_ad"):
        extracted["deadline_ad"] = ad_dl
    final_ad = str(extracted.get("deadline_ad") or "")
    if bs_dl:
        extracted["deadline_bs"] = bs_dl
    elif final_ad:
        converted_bs = ad_to_bs_iso(final_ad)
        if converted_bs:
            extracted["deadline_bs"] = converted_bs

    # Extract optional employer phone number if printed on page (never guess)
    from config import sanitize_contact_phone
    m_phone = re.search(
        r"(?<!\d)(?:\+?977[\s\-]?)?(?:9[78]\d[\d\s\-]{7,10}|0[1-9]\d[\d\s\-]{5,9})(?!\d)",
        plain_text or combined,
    )
    if m_phone:
        safe_phone = sanitize_contact_phone(m_phone.group(0))
        if safe_phone:
            extracted["contact_phone"] = safe_phone

    # Harvest links/buttons/PDFs BEFORE HTML stripping, and extract ref/metadata
    from link_extractor import extract_links_from_html
    from metadata_extractor import extract_notice_metadata

    harvest = extract_links_from_html(html, url, ocr_text="", detail_selector=detail_selector or "")
    meta = extract_notice_metadata(
        title=str(extracted.get("title") or ""),
        raw_text=plain_text or combined,
        html=html,
        default_organization=str(extracted.get("organization") or ""),
    )
    if meta.reference_number and not extracted.get("notice_number"):
        extracted["notice_number"] = meta.reference_number
    extracted["reference_number"] = meta.reference_number or str(extracted.get("notice_number") or "")
    extracted["notice_subtype"] = meta.notice_subtype
    extracted["application_email"] = meta.application_email or (harvest.emails[0] if harvest.emails else "")
    extracted["closing_time"] = meta.closing_time
    extracted["issuing_organization"] = meta.issuing_organization
    extracted["apply_url"] = harvest.apply_url
    extracted["apply_via_portal"] = "1" if harvest.apply_via_portal else ""
    extracted["document_links"] = [d.to_dict() for d in harvest.document_links]
    extracted["reference_links"] = [r.to_dict() for r in harvest.reference_links]
    extracted["harvested_links"] = [c.to_dict() for c in harvest.candidates]
    extracted["access_note"] = harvest.access_note

    from config import classify_apply_route, classify_issuer

    extracted["issuer_type"] = classify_issuer(
        str(extracted.get("organization") or meta.issuing_organization or ""),
        url,
        plain_text or combined,
    )
    route, rank = classify_apply_route(
        apply_url=harvest.apply_url,
        application_email=str(extracted.get("application_email") or ""),
        contact_phone=str(extracted.get("contact_phone") or ""),
        apply_via_portal=harvest.apply_via_portal,
        text=plain_text or combined,
    )
    extracted["apply_route"] = route
    extracted["priority_rank"] = rank

    extracted["detail_fetched"] = "1"
    return extracted


def _build_offline_test_fixtures() -> list[ScoutItem]:
    """Rich deterministic fallback items used when --offline is passed."""
    today = today_nepal_ad()
    d_job = (today + timedelta(days=18)).isoformat()
    d_tender = (today + timedelta(days=24)).isoformat()
    return [
        ScoutItem(
            type="job",
            source_id="lok-sewa-aayog",
            title="Section Officer (Administration & Public Management)",
            organization="Public Service Commission (Lok Sewa Aayog)",
            location="Kathmandu",
            category="Government",
            source_url="https://psc.gov.np/",
            source_name="Public Service Commission / Lok Sewa Aayog",
            source_trusted=True,
            job_type="Full-time",
            experience_level="Entry Level",
            salary="Nepal Government Officer III Pay Scale",
            notice_number="PSC-ADV-2082/83-16681",
            deadline_ad=d_job,
            deadline_bs="2083-01-15",
            raw_text=(
                "Role Overview: Public Service Commission (Lok Sewa Aayog) invites online "
                "applications from eligible Nepali citizens for Gazetted Third-Class Section "
                "Officer roles across Nepal Administration, Foreign Affairs, and Audit services."
            ),
        ),
        ScoutItem(
            type="job",
            source_id="merojob",
            title="Senior React & Node.js Software Engineer",
            organization="Himalayan FinTech Pvt. Ltd.",
            location="Lalitpur",
            category="IT",
            source_url="https://merojob.com/",
            source_name="MeroJob",
            source_trusted=False,
            job_type="Full-time",
            experience_level="Senior Level",
            salary="NPR 1,20,000 - 1,80,000 / month",
            deadline_ad=d_job,
            raw_text=(
                "Responsibilities: Architect and maintain digital banking and payment web portals "
                "using React, TypeScript, Node.js, and PostgreSQL. Qualifications: Bachelor in CS/IT, "
                "4+ years production React & Node.js experience."
            ),
        ),
        ScoutItem(
            type="tender",
            source_id="bolpatra-egp",
            title="Supply and Installation of Municipal Solar Street Lights (NCB e-GP)",
            organization="Pokhara Metropolitan City",
            location="Pokhara",
            category="Energy & Hydropower",
            source_url="https://bolpatra.gov.np/",
            source_name="Nepal e-GP / Bolpatra",
            source_trusted=True,
            notice_number="IFB-PMC-NCB-2082/83-042",
            estimated_budget="NPR 18,500,000 (excl. VAT)",
            deadline_ad=d_tender,
            deadline_bs="2083-01-21",
            raw_text=(
                "Invitation for Electronic Bids (NCB) via PPMO e-GP portal for supplying, "
                "delivering, installing, and commissioning LED solar street lighting systems."
            ),
        ),
    ]


def _ideas_from_headings(
    headings: list[str],
    how_many: int,
    avoid: list[str],
    target_categories: list[str] | None = None,
) -> list[dict[str, Any]]:
    """
    Turn competitor blog headings into ORIGINAL JobsGhar topic ideas (gap analysis) with Gemini.
    Returns [] when no API key / API failure, so the evergreen pool is used instead.
    """
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or not headings or how_many <= 0:
        return []
    try:
        from google import genai  # type: ignore
        from google.genai import types  # type: ignore

        client = genai.Client(api_key=api_key)
        allowed_blog_cats = ", ".join(BLOG_CATEGORIES)
        prio_note = (
            f" Prioritize these underrepresented categories first: {', '.join(target_categories)}."
            if target_categories
            else ""
        )
        prompt = (
            "You are the editor of JobsGhar, a Nepal-only job, tender and free CV-builder portal. "
            f"Below are headings recently published by competitor Nepali job portals:\n- "
            + "\n- ".join(headings[:24])
            + f"\n\nPropose {how_many} NEW blog topics for JobsGhar that Nepali job seekers search for "
            "(Lok Sewa, bank jobs, tenders/e-GP, CVs, interviews, safe job search, salaries, abroad vs home). "
            f"Choose each category from EXACTLY these 5 values: {allowed_blog_cats}.{prio_note} "
            "Each must have an ORIGINAL angle and title - never reuse or lightly reword a competitor heading. "
            "Do not repeat these existing titles:\n- "
            + "\n- ".join(avoid[:40])
            + '\n\nReturn JSON: [{"topic": "...", "category": "...", "keywords": ["...", "..."]}]'
        )
        model_name = os.getenv("GEMINI_TEXT_MODEL", "gemini-3.5-flash-lite")
        from writer_seo import call_gemini_with_rate_limit

        resp = call_gemini_with_rate_limit(
            lambda: client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(response_mime_type="application/json", temperature=0.7),
            ),
            label="scout._ideas_from_headings",
            api_key=api_key,
        )
        data = json.loads(resp.text)
        out: list[dict[str, Any]] = []
        for row in data if isinstance(data, list) else []:
            if isinstance(row, dict) and isinstance(row.get("topic"), str) and 20 <= len(row["topic"]) <= 140:
                out.append(
                    {
                        "topic": row["topic"].strip(),
                        "category": normalize_blog_category(str(row.get("category") or "Career Advice")),
                        "keywords": [str(k)[:60] for k in (row.get("keywords") or [])][:6],
                        "origin": "trend-gap",
                    }
                )
        return out[:how_many]
    except Exception as exc:
        err_msg = str(exc).replace(api_key, "***") if api_key else str(exc)
        print(f"[GEMINI ERROR] scout._ideas_from_headings ({model_name if 'model_name' in locals() else 'gemini'}): {type(exc).__name__}: {err_msg}")
        return []


def _select_balanced_blog_topics(
    candidates: list[dict[str, Any]],
    max_items: int,
    category_counts: dict[str, int] | None = None,
) -> list[dict[str, Any]]:
    """
    Pick up to `max_items` blog topics spread across all BLOG_CATEGORIES,
    always choosing from the category with the fewest existing drafts + published posts first.
    """
    counts: dict[str, int] = {cat: 0 for cat in BLOG_CATEGORIES}
    for cat, cnt in (category_counts or {}).items():
        norm = normalize_blog_category(cat)
        counts[norm] = counts.get(norm, 0) + int(cnt)

    remaining = [
        {**c, "category": normalize_blog_category(str(c.get("category") or "Career Advice"))}
        for c in candidates
    ]
    picked: list[dict[str, Any]] = []
    while remaining and len(picked) < max_items:
        best_idx = min(
            range(len(remaining)),
            key=lambda i: (counts.get(remaining[i]["category"], 0), i),
        )
        chosen = remaining.pop(best_idx)
        picked.append(chosen)
        counts[chosen["category"]] = counts.get(chosen["category"], 0) + 1
    return picked


def load_local_blog_reference(
    topic: str,
    topic_slug: str = "",
    references_dir: Path | None = None,
) -> list[dict[str, str]]:
    """
    Load optional per-topic reference file `agents/references/<topic-slug>.md` if present.
    Supports optional top header lines (`Source:`, `Title:`, `Checked:`) followed by official pasted text.
    Always prioritized BEFORE fetched `reference_urls`.
    """
    ref_dir = references_dir or REFERENCES_DIR
    slug = (topic_slug or slugify(topic, 72)).strip()
    if not slug:
        return []
    path = ref_dir / f"{slug}.md"
    if not path.is_file():
        return []
    raw = path.read_text(encoding="utf-8", errors="ignore").strip()
    if not raw:
        return []

    source_url = ""
    title = f"Official Reference — {topic}"
    checked_on = today_nepal_ad().isoformat()
    body_lines: list[str] = []
    in_header = True
    for line in raw.splitlines():
        stripped = line.strip()
        if in_header and not stripped:
            in_header = False
            continue
        if in_header:
            low = stripped.lower()
            if low.startswith(("source:", "url:")):
                source_url = stripped.split(":", 1)[1].strip()
                continue
            if low.startswith("title:"):
                title = stripped.split(":", 1)[1].strip() or title
                continue
            if low.startswith(("checked:", "date:")):
                checked_on = stripped.split(":", 1)[1].strip()[:10] or checked_on
                continue
            in_header = False
        body_lines.append(line)

    body = "\n".join(body_lines).strip()
    if len(body) < 120:
        return []
    return [
        {
            "url": source_url,
            "title": title,
            "text": body[:12000],
            "fetched_on": checked_on,
            "kind": "local",
        }
    ]


def load_blog_source_allowlist(domains_path: Path | None = None) -> set[str]:
    """Load official/allowlisted blog source domains from agents/blog_source_domains.txt."""
    path = domains_path or BLOG_SOURCE_DOMAINS_PATH
    domains = set(DEFAULT_OFFICIAL_BLOG_DOMAINS)
    if path.is_file():
        for raw in path.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = raw.strip().lower()
            if not line or line.startswith("#"):
                continue
            if line.startswith("www."):
                line = line[4:]
            domains.add(line)
    return domains


def is_official_blog_domain(url_or_host: str, allowlist: set[str] | None = None) -> bool:
    """Return True if the URL's host ends with .gov.np or matches the official allowlist."""
    raw = (url_or_host or "").strip()
    if not raw:
        return False
    host = (urlparse(raw).hostname or raw).lower().strip()
    if host.startswith("www."):
        host = host[4:]
    if not host or "." not in host:
        return False
    if host == "gov.np" or host.endswith(".gov.np"):
        return True
    allowed = allowlist if allowlist is not None else load_blog_source_allowlist()
    return any(host == d or host.endswith("." + d) for d in allowed)


def load_blog_source_links(links_path: Path | None = None) -> dict[str, list[str]]:
    """
    Parse `agents/blog_source_links.txt` lines of the form:
      <topic title or slug> | <url>
    Returns a map keyed by normalized lowercase topic title AND slug -> list of URLs.
    """
    path = links_path or BLOG_SOURCE_LINKS_PATH
    mapping: dict[str, list[str]] = {}
    if not path.is_file():
        return mapping
    for raw in path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "|" not in line:
            continue
        topic_part, url_part = line.split("|", 1)
        key_raw = topic_part.strip().lower()
        url = url_part.strip()
        if not key_raw or not url.lower().startswith(("http://", "https://")):
            continue
        slug_key = slugify(key_raw, 72)
        for k in (key_raw, slug_key):
            if k:
                urls = mapping.setdefault(k, [])
                if url not in urls:
                    urls.append(url)
    return mapping


def _is_robots_allowed(
    url: str,
    fetcher: _ResilientFetcher | None,
    cache: dict[str, Any],
) -> bool:
    """Check robots.txt politely using RobotFileParser. Returns True if allowed or robots.txt unavailable."""
    if fetcher is None:
        return True
    parsed = urlparse(url)
    if not parsed.scheme or not parsed.netloc:
        return False
    origin = f"{parsed.scheme}://{parsed.netloc}"
    if origin not in cache:
        from urllib.robotparser import RobotFileParser

        rp = RobotFileParser()
        try:
            st, txt, _ = fetcher.get(f"{origin}/robots.txt", render=False)
            if st == 200 and txt:
                rp.parse(txt.splitlines())
                cache[origin] = rp
            else:
                cache[origin] = None
        except Exception:
            cache[origin] = None
    rp_obj = cache.get(origin)
    if rp_obj is None:
        return True
    try:
        return bool(rp_obj.can_fetch("*", url))
    except Exception:
        return True


def save_auto_blog_reference(
    topic: str,
    slug: str,
    sources: list[dict[str, Any]],
    auto_dir: Path | None = None,
) -> Path | None:
    """Save fetched reference text to `agents/references/auto/<slug>.md` with URLs & date header."""
    if not slug or not sources:
        return None
    target_dir = auto_dir or AUTO_REFERENCES_DIR
    target_dir.mkdir(parents=True, exist_ok=True)
    fetched_on = today_nepal_ad().isoformat()
    urls = [str(s.get("url") or "").strip() for s in sources if s.get("url")]
    header = [
        f"Title: {topic}",
        f"Checked: {fetched_on}",
        f"Sources: {', '.join(urls)}" if urls else "Sources: none",
        "",
    ]
    blocks = []
    for s in sources:
        u = str(s.get("url") or "").strip()
        tag = " [unofficial source]" if s.get("unofficial") else ""
        txt = str(s.get("text") or "").strip()
        if txt:
            blocks.append(f"## {u}{tag}\n\n{txt}")
    content = "\n".join(header) + "\n\n".join(blocks) + "\n"
    out_path = target_dir / f"{slug}.md"
    out_path.write_text(content, encoding="utf-8")
    return out_path


def list_blog_topics_needing_source(
    references_dir: Path | None = None,
    sources_path: Path | None = None,
    links_path: Path | None = None,
) -> list[tuple[str, str]]:
    """
    Return [(topic, 'agents/references/<slug>.md'), ...] for every blog topic in sources.yaml
    that has neither a local reference file nor any configured/manual reference URLs.
    """
    cfg = load_sources_config(sources_path or SOURCES_PATH)
    manual_links = load_blog_source_links(links_path)
    missing: list[tuple[str, str]] = []
    for entry in cfg.get("blog_topics", []):
        topic = str(entry.get("topic") or "").strip()
        if not topic:
            continue
        slug = str(entry.get("slug") or slugify(topic, 72)).strip()
        local_refs = load_local_blog_reference(topic, slug, references_dir=references_dir)
        auto_refs = load_local_blog_reference(topic, slug, references_dir=(references_dir or REFERENCES_DIR) / "auto")
        ref_urls = [str(u).strip() for u in (entry.get("reference_urls") or []) if str(u).strip()]
        extra_urls = manual_links.get(topic.lower(), []) + manual_links.get(slug.lower(), [])
        if not local_refs and not auto_refs and not ref_urls and not extra_urls:
            missing.append((topic, f"agents/references/{slug}.md"))
    return missing


def _fetch_blog_reference_sources(
    urls: list[str],
    fetcher: _ResilientFetcher | None,
    skip_http: bool = False,
    *,
    allowlist: set[str] | None = None,
    manual_urls: set[str] | None = None,
    robots_cache: dict[str, Any] | None = None,
) -> tuple[list[dict[str, Any]], list[str]]:
    """
    Fetch primary/official reference URLs for a blog topic before calling Gemini.
    - `sources.yaml` URLs are fetched ONLY if on the official allowlist.
    - `blog_source_links.txt` (`manual_urls`) are allowed even if unofficial, but marked `unofficial: True`.
    - Respects robots.txt; never bypasses blocks.
    Returns `(sources, failed_reasons)`.
    """
    if not urls:
        return [], []
    if skip_http or fetcher is None:
        return [], [f"{u} (offline)" for u in urls[:4]]

    fetched_on = today_nepal_ad().isoformat()
    results: list[dict[str, Any]] = []
    failures: list[str] = []
    seen: set[str] = set()
    allowed = allowlist if allowlist is not None else load_blog_source_allowlist()
    manual = manual_urls or set()
    rb_cache = robots_cache if robots_cache is not None else {}

    for raw_url in urls[:4]:
        u = (raw_url or "").strip()
        if not u or u in seen:
            continue
        seen.add(u)
        official = is_official_blog_domain(u, allowlist=allowed)
        is_manual = u in manual
        if not official and not is_manual:
            failures.append(f"{u} (not on allowlist)")
            continue
        if not _is_robots_allowed(u, fetcher, rb_cache):
            failures.append(f"{u} (blocked by robots.txt)")
            continue
        try:
            status, html, err = fetcher.get(u)
            txt = ""
            page_title = u
            if status in (403, 429, 503):
                failures.append(f"{u} (blocked HTTP {status})")
                continue
            if status == 200 and html:
                soup = BeautifulSoup(html, "lxml")
                if soup.title and soup.title.string:
                    page_title = " ".join(soup.title.string.split())[:140]
                for tag in soup(["script", "style", "noscript", "svg", "nav", "footer"]):
                    tag.decompose()
                txt = " ".join(soup.get_text(" ", strip=True).split())
            if len(txt) < 250:
                status2, html2, err2 = fetcher.get(u, render=True)
                if status2 in (403, 429, 503):
                    failures.append(f"{u} (blocked HTTP {status2})")
                    continue
                if status2 == 200 and html2:
                    soup2 = BeautifulSoup(html2, "lxml")
                    if soup2.title and soup2.title.string:
                        page_title = " ".join(soup2.title.string.split())[:140]
                    for tag in soup2(["script", "style", "noscript", "svg", "nav", "footer"]):
                        tag.decompose()
                    txt2 = " ".join(soup2.get_text(" ", strip=True).split())
                    if len(txt2) > len(txt):
                        txt = txt2
                elif status != 200:
                    failures.append(f"{u} (blocked/error: HTTP {status2 or status} {err2 or err or ''})".strip())
                    continue
            if len(txt) >= 120:
                results.append(
                    {
                        "url": u,
                        "title": page_title or u,
                        "text": txt[:6000],
                        "fetched_on": fetched_on,
                        "kind": "web",
                        "unofficial": "true" if not official else "",
                    }
                )
            else:
                failures.append(f"{u} (empty: {len(txt)} chars)")
        except Exception as exc:
            failures.append(f"{u} (blocked/error: {type(exc).__name__})")
            continue
    return results, failures


_LAST_BLOG_TOPIC_REPORT: list[dict[str, Any]] = []


def get_last_blog_topic_report() -> list[dict[str, Any]]:
    """Return per-topic source diagnostics from the most recent scout_blog_topics() run."""
    return list(_LAST_BLOG_TOPIC_REPORT)


def scout_blog_topics(
    max_items: int = 1,
    skip_http: bool = False,
    fetcher: _ResilientFetcher | None = None,
    existing_hashes: set[str] | None = None,
    blog_category_counts: dict[str, int] | None = None,
    evaluate_when_capped: bool = False,
) -> tuple[list[ScoutItem], list[SourceRunStat]]:
    """
    Select balanced blog topics across all BLOG_CATEGORIES (fewest drafts + posts first).
    For each candidate topic:
      1) Check `agents/references/<topic-slug>.md` first.
      2) Otherwise fetch allowlisted `reference_urls` and `agents/blog_source_links.txt` URLs
         (saving >= 1,500 chars to `agents/references/auto/<slug>.md`), or fall back to existing `auto/<slug>.md`.
      3) Topic is writable only if combined source text is >= 1,500 chars.
    """
    global _LAST_BLOG_TOPIC_REPORT
    _LAST_BLOG_TOPIC_REPORT = []

    if max_items <= 0 and not evaluate_when_capped:
        return [], []

    cfg = load_sources_config()
    allowlist = load_blog_source_allowlist()
    manual_links_map = load_blog_source_links()
    robots_cache: dict[str, Any] = {}
    blog_stats: list[SourceRunStat] = []
    own_fetcher = fetcher is None
    if own_fetcher and not skip_http:
        timeout = float(os.getenv("AGENT_HTTP_TIMEOUT_SEC", "12"))
        fetcher = _ResilientFetcher(timeout=timeout)

    try:
        for src in cfg.get("blog_discovery_sources", []):
            enabled = bool(src.get("enabled", True))
            stat = SourceRunStat(
                source_id=src.get("id", "blog-source"),
                name=src.get("name", "Blog Source"),
                tier=3,
                type="blog",
                url=src.get("url", ""),
                enabled=enabled,
                last_run_at=_now_iso(),
            )
            if not enabled:
                stat.last_error = "Disabled in sources.yaml"
            elif skip_http:
                stat.last_error = "Not fetched (offline mode)"
            blog_stats.append(stat)

        from config import compute_dedupe_hash

        taken = existing_hashes or set()

        def _is_new(title: str) -> bool:
            return compute_dedupe_hash(title, "JobsGhar Editorial", "") not in taken

        evergreen = [t for t in cfg.get("blog_topics", []) if _is_new(t["topic"])]

        cat_counts = {cat: 0 for cat in BLOG_CATEGORIES}
        for cat, cnt in (blog_category_counts or {}).items():
            norm = normalize_blog_category(cat)
            cat_counts[norm] = cat_counts.get(norm, 0) + int(cnt)

        ordered_candidates = _select_balanced_blog_topics(evergreen, len(evergreen), category_counts=cat_counts)

        healthy_blog_src = blog_stats[0].source_id if blog_stats else "merojob-blog"
        items: list[ScoutItem] = []
        skipped_no_source: list[str] = []

        for entry in ordered_candidates:
            topic = str(entry["topic"]).strip()
            slug = str(entry.get("slug") or slugify(topic, 72)).strip()
            yaml_urls = [str(u).strip() for u in (entry.get("reference_urls") or []) if str(u).strip()]
            manual_urls_list = list(dict.fromkeys(
                manual_links_map.get(topic.lower(), []) + manual_links_map.get(slug.lower(), [])
            ))
            ref_urls = list(dict.fromkeys(yaml_urls + manual_urls_list))

            # 1. Manual local reference file ALWAYS checked and placed first
            local_refs = load_local_blog_reference(topic, slug)
            url_refs: list[dict[str, Any]] = []
            failures: list[str] = []

            if not local_refs:
                # 2. Fetch allowlisted reference_urls + manual blog_source_links.txt URLs
                url_refs, failures = _fetch_blog_reference_sources(
                    ref_urls,
                    fetcher,
                    skip_http=skip_http,
                    allowlist=allowlist,
                    manual_urls=set(manual_urls_list),
                    robots_cache=robots_cache,
                )
                fetched_chars = sum(len(str(s.get("text") or "")) for s in url_refs)
                if fetched_chars >= BLOG_MIN_SOURCE_CHARS:
                    save_auto_blog_reference(topic, slug, url_refs)
                else:
                    # Fall back to previously saved auto reference if available
                    auto_refs = load_local_blog_reference(topic, slug, references_dir=AUTO_REFERENCES_DIR)
                    if auto_refs and sum(len(str(s.get("text") or "")) for s in auto_refs) >= BLOG_MIN_SOURCE_CHARS:
                        url_refs = auto_refs

            fetched_sources = local_refs + url_refs
            total_chars = sum(len(str(s.get("text") or "")) for s in fetched_sources)
            writable = total_chars >= BLOG_MIN_SOURCE_CHARS

            _LAST_BLOG_TOPIC_REPORT.append(
                {
                    "topic": topic,
                    "slug": slug,
                    "sources_found": len(fetched_sources),
                    "chars": total_chars,
                    "writable": writable,
                    "failures": failures,
                }
            )

            if not writable:
                skipped_no_source.append(f"{topic} (agents/references/{slug}.md)")
                continue

            if len(items) < max_items:
                reader = str(entry.get("reader") or "Nepal job seeker").strip()
                primary_url = next((s["url"] for s in fetched_sources if s.get("url")), "") or (
                    ref_urls[0] if ref_urls else "https://jobsghar.com/blog"
                )
                items.append(
                    ScoutItem(
                        type="blog",
                        source_id=healthy_blog_src,
                        title=topic,
                        organization="JobsGhar Editorial",
                        location="Nepal",
                        category=normalize_blog_category(entry.get("category", "Career Advice")),
                        source_url=primary_url,
                        source_name="JobsGhar Editorial Scout",
                        source_trusted=True,
                        raw_text=f"Write a thorough, original Nepal career guide for {reader} about: {topic}.",
                        keywords_hint=entry.get("keywords", []),
                        blog_reader=reader,
                        reference_urls=[str(s.get("url") or "") for s in fetched_sources if s.get("url")] or ref_urls,
                        fetched_sources=fetched_sources,
                    )
                )

        if blog_stats and skipped_no_source:
            blog_stats[0].debug_samples.extend(f"NEEDS-SOURCE {s}" for s in skipped_no_source)
            if not items and not blog_stats[0].last_error:
                blog_stats[0].last_error = f"Needs source material ({len(skipped_no_source)} topics skipped)"

        return items, blog_stats
    finally:
        if own_fetcher and fetcher is not None:
            fetcher.close()


POOL_MULTIPLIER = 6  # fetch extra candidates so skipping old/duplicate items still fills quota


def _discover_source_candidates(
    fetcher: _ResilientFetcher,
    src: dict[str, Any],
    per_source_limit: int,
    known_urls: set[str] | None = None,
) -> tuple[list[tuple[str, str, str]], SourceRunStat]:
    """
    Run 3-stage link discovery for a single source:
    1. HTML selector + URL include/exclude filters
    2. Embedded JSON-LD JobPosting / ItemList
    3. sitemap.xml fallback when HTML yields 0 kept links
    Returns ([(url, title, card_text), ...], SourceRunStat).
    """
    stat = SourceRunStat(
        source_id=src.get("id", "unknown"),
        name=src.get("name", "Unknown Source"),
        tier=int(src.get("tier", 2)),
        type=src.get("type", "job"),
        url=src.get("url", ""),
        enabled=bool(src.get("enabled", True)),
        last_run_at=_now_iso(),
    )

    if not stat.enabled:
        stat.last_error = "Disabled in sources.yaml"
        return [], stat

    candidates: list[tuple[str, str, str]] = []
    known_norm = {normalize_url(u) for u in (known_urls or ()) if u}
    ordered_seen: dict[str, None] = dict.fromkeys(known_norm)  # deterministic membership + order
    pool = max(per_source_limit * POOL_MULTIPLIER, per_source_limit + 4)

    # Sitemap-first discovery for sources configured with `discover: sitemap` (e.g. NecoJobs)
    if str(src.get("discover", "")).lower() == "sitemap" and src.get("sitemap_url"):
        sm_hits = _extract_sitemap_candidates(fetcher, src["sitemap_url"], src, limit=pool)
        if sm_hits:
            stat.discovery_method = "sitemap"
            stat.http_status = 200
            for sm_url, sm_title in sm_hits:
                norm_sm = normalize_url(sm_url)
                if norm_sm and norm_sm not in ordered_seen:
                    ordered_seen[norm_sm] = None
                    candidates.append((norm_sm, sm_title[:180], sm_title))
            stat.links_found = len(candidates)
            return candidates[:pool], stat

    render = str(src.get("render", "")).lower() == "js"
    status, html, err = fetcher.get(src["url"], render=True) if render else fetcher.get(src["url"])
    if render:
        stat.discovery_method = "browser"
    stat.http_status = status
    stat.response_bytes = len(html.encode("utf-8", errors="ignore")) if html else 0

    if status == 200 and html:
        soup = BeautifulSoup(html, "lxml")
        # Extract JSON-LD before stripping <script> tags
        jsonld_hits = _extract_jsonld_candidates(html, src["url"], src)

        # Strip header, footer, nav, sidebars, pagination, and related/recommended widgets
        for noise in soup.select(_NOISE_SELECTORS):
            noise.decompose()

        # Scope strictly to main listing container when present
        list_container = None
        list_sel = src.get("list_container_selector")
        if list_sel:
            list_container = soup.select_one(list_sel)
        scope = list_container if list_container is not None else soup

        all_anchors = scope.find_all("a", href=True)
        # If scoped container was empty, fall back to cleaned soup body
        if not all_anchors and scope is not soup:
            scope = soup
            all_anchors = soup.find_all("a", href=True)

        stat.raw_links = len(all_anchors)
        stat.debug_samples = [
            urljoin(src["url"], (a.get("href") or "").strip())
            for a in all_anchors[:400:25]
        ][:12]

        # Stage 1: Preserve exact top-to-bottom (newest-first) DOM order via ordered dedupe
        selector = src.get("link_selector", "a[href]")
        selected_anchors = scope.select(selector)
        ordered_anchors = list(dict.fromkeys(list(selected_anchors) + all_anchors))
        for anchor in ordered_anchors:
            if len(candidates) >= pool:
                break
            href = (anchor.get("href") or "").strip()
            if not href or href.startswith("#") or href.startswith("javascript:"):
                continue
            full_url = normalize_url(urljoin(src["url"], href))
            if not full_url or full_url in ordered_seen or not _url_matches_source(full_url, src):
                continue
            title = " ".join(anchor.get_text(" ", strip=True).split())
            if len(title) < 5:
                title = (anchor.get("title") or anchor.get("aria-label") or "").strip()
            if len(title) < 5:
                slug_part = urlparse(full_url).path.strip("/").rsplit("/", 1)[-1]
                title = re.sub(r"[-_]+", " ", re.sub(r"-\d+$", "", slug_part)).strip().title()
            if len(title) < 5:
                continue

            ordered_seen[full_url] = None
            parent_text = (
                " ".join(anchor.parent.get_text(" ", strip=True).split())
                if anchor.parent
                else title
            )
            candidates.append((full_url, title[:180], parent_text[:1200]))

        # Stage 2: Embedded JSON-LD JobPosting / ItemList fallback (preserves source order)
        if len(candidates) < pool:
            for j_url, j_title, _ in jsonld_hits:
                norm_j = normalize_url(j_url)
                if norm_j and norm_j not in ordered_seen:
                    ordered_seen[norm_j] = None
                    candidates.append((norm_j, j_title[:180], j_title))
                    stat.discovery_method = "jsonld"
                    if len(candidates) >= pool:
                        break

    # Stage 3: sitemap.xml fallback when HTML/JSON-LD yielded 0 kept links
    if not candidates and src.get("sitemap_url"):
        sm_hits = _extract_sitemap_candidates(
            fetcher, src["sitemap_url"], src, limit=pool
        )
        if sm_hits:
            stat.discovery_method = "sitemap"
            for sm_url, sm_title in sm_hits:
                norm_sm = normalize_url(sm_url)
                if norm_sm and norm_sm not in ordered_seen:
                    ordered_seen[norm_sm] = None
                    candidates.append((norm_sm, sm_title[:180], sm_title))

    stat.links_found = len(candidates)
    if not candidates:
        if err:
            stat.last_error = err
        elif stat.raw_links == 0 and render:
            stat.last_error = "Browser rendered the page but found 0 links - check url/selector (see --verbose)"
        elif stat.raw_links == 0:
            stat.last_error = "JS-rendered / SPA shell (0 HTML links) - set `render: js` for this source"
        else:
            stat.last_error = f"0/{stat.raw_links} links matched portal URL patterns"

    return candidates[:pool], stat


def prioritize_items_for_quota(items: list[ScoutItem], limit: int | None = None) -> list[ScoutItem]:
    """
    Sort items by apply priority_rank (1=direct, 2=portal, 3=none), then freshness (posted_at desc)
    BEFORE applying per-source or per-run caps.
    """
    def _sort_key(it: ScoutItem) -> tuple[int, int, str]:
        rank = int(getattr(it, "priority_rank", 3) or 3)
        p = str(getattr(it, "posted_at", "") or "")
        # Newer posted_at sorts earlier: invert YYYYMMDD or use 0 vs 1
        has_date = 0 if p else 1
        inv_date = "".join(chr(ord("9") - ord(c) + ord("0")) if c.isdigit() else c for c in p[:10]) if p else "z"
        return (rank, has_date, inv_date)

    ordered = sorted(items, key=_sort_key)
    return ordered[:limit] if limit is not None else ordered


def run_scout(
    per_source_limit: int = 2,
    blog_limit: int = 2,
    allow_offline_fallback: bool = True,
    offline: bool = False,
    known_urls: set[str] | None = None,
    existing_hashes: set[str] | None = None,
    blog_category_counts: dict[str, int] | None = None,
    only: set[str] | None = None,
    verbose: bool = False,
    only_blogs: bool = False,
) -> tuple[list[ScoutItem], list[SourceRunStat]]:
    """
    Fetch listings across ALL enabled Tier 1, Tier 2, and Tier 3 sources using deterministic
    per-source quotas so Tier 1 never starves Tier 2 job portals or Tier 3 blog discovery.
    Each source is isolated in a try/except block so one failing portal never blocks the rest.
    """
    cfg = load_sources_config()
    sources = [] if only_blogs else sorted(cfg.get("sources", []), key=lambda s: int(s.get("tier", 2)))
    if only and not only_blogs:
        sources = [s for s in sources if s.get("id") in only]
    delay = float(os.getenv("AGENT_REQUEST_DELAY_SEC", "0.6"))
    timeout = float(os.getenv("AGENT_HTTP_TIMEOUT_SEC", "14"))
    max_age_days = int(os.getenv("MAX_POSTING_AGE_DAYS", "1"))
    today_ad = today_nepal_ad()
    headroom = per_source_limit + 2

    discovered: list[ScoutItem] = []
    all_stats: list[SourceRunStat] = []
    blog_items: list[ScoutItem] = []

    if not offline:
        fetcher = _ResilientFetcher(timeout=timeout)
        try:
            for src in sources:
                item_type = src.get("type", "job")
                if item_type not in ("job", "tender"):
                    continue

                try:
                    source_t0 = time.monotonic()
                    per_source_timeout = float(os.getenv("SOURCE_TIMEOUT_SEC", "240"))
                    candidates, stat = _discover_source_candidates(
                        fetcher, src, per_source_limit, known_urls=known_urls
                    )
                    all_stats.append(stat)
                    default_org = src.get("default_organization", src["name"])
                    src_discovered: list[ScoutItem] = []
                    not_listing = 0
                    scan_cap = max(headroom * 2, headroom + 4)

                    for full_url, title, card_text in candidates:
                        if len(src_discovered) >= scan_cap:
                            break
                        if (time.monotonic() - source_t0) > per_source_timeout:
                            stat.last_error = f"Source timeout ({int(per_source_timeout)}s limit reached)"
                            break
                        try:
                            render = str(src.get("render", "")).lower() == "js"
                            detail = _extract_detail_page(
                                fetcher,
                                full_url,
                                card_text,
                                render=render,
                                detail_selector=src.get("detail_container_selector"),
                            )
                        except Exception as detail_exc:
                            if verbose:
                                stat.debug_samples.append(f"DETAIL-ERR {full_url}: {detail_exc}")
                            continue
                        time.sleep(delay * 0.4)

                        page_text = detail.get("raw_text") or card_text
                        if not looks_like_listing(page_text):
                            not_listing += 1
                            if verbose:
                                stat.debug_samples.append(f"NOT-A-LISTING {full_url}")
                            continue

                        # Jobs keep the 1-day freshness rule; notices keep future deadline or first-seen without deadline
                        posted_at = str(detail.get("posted_at") or "").strip()
                        if item_type == "job" and posted_at and max_age_days >= 0:
                            try:
                                age_days = (today_ad - date.fromisoformat(posted_at)).days
                                if age_days > max_age_days:
                                    stat.skipped_old += 1
                                    if verbose:
                                        stat.debug_samples.append(
                                            f"SKIPPED-OLD ({posted_at}, {age_days}d) {full_url}"
                                        )
                                    continue
                            except ValueError:
                                posted_at = ""
                        if not posted_at:
                            stat.no_posted_date += 1

                        is_single_org_source = bool(src.get("trusted")) and src.get("id") != "bolpatra-egp"
                        org = detail.get("organization") or (default_org if is_single_org_source else "")
                        final_title = pick_title(
                            list(detail.get("title_candidates") or []) + [title],
                            full_url,
                            exclude_org=org,
                        )
                        final_type = classify_type(final_title, item_type)
                        if final_type == "tender":
                            norm_loc, _ = extract_tender_location(
                                str(detail.get("location") or ""),
                                final_title,
                                org,
                            )
                            norm_cat = normalize_tender_category(
                                final_title,
                                str(detail.get("procurement_category") or ""),
                                org,
                                page_text,
                            )
                            norm_job_type = ""
                            norm_exp = ""
                        else:
                            raw_loc = detail.get("location") or src.get("default_location", "Kathmandu")
                            norm_loc = normalize_nepal_location(raw_loc)
                            norm_cat = normalize_job_category(
                                src.get("default_category", "Other"),
                                f"{final_title} {page_text[:600]}",
                            )
                            norm_job_type = normalize_job_type(detail.get("job_type", "Full-time"))
                            norm_exp = normalize_experience_level(
                                detail.get("experience_level", ""),
                                final_title,
                                detail.get("years_hint", ""),
                            )

                        src_discovered.append(
                            ScoutItem(
                                type=final_type,
                                source_id=src["id"],
                                title=final_title,
                                organization=org,
                                location=norm_loc,
                                category=norm_cat,
                                source_url=normalize_url(full_url) or full_url,
                                source_name=src["name"],
                                source_trusted=bool(src.get("trusted", False)),
                                raw_text=page_text[:20000] if detail.get("detail_fetched") else card_text[:4000],
                                job_type=norm_job_type,
                                experience_level=norm_exp,
                                education=str(detail.get("education") or "")[:120],
                                vacancy_count=str(detail.get("vacancy_count") or "")[:20],
                                salary=detail.get("salary", ""),
                                notice_number=detail.get("notice_number", ""),
                                posted_at=posted_at,
                                deadline_ad=detail.get("deadline_ad", ""),
                                deadline_bs=detail.get("deadline_bs"),
                                contact_phone=str(detail.get("contact_phone") or "")[:20],
                                detail_fetched=bool(detail.get("detail_fetched")),
                                source_text_truncated=bool(detail.get("source_text_truncated")),
                                logo_hint=detail.get("logo_hint", ""),
                                org_is_site_owner=bool(src.get("trusted", False)) and org == default_org,
                                apply_url=str(detail.get("apply_url") or ""),
                                apply_via_portal=bool(detail.get("apply_via_portal")),
                                document_links=list(detail.get("document_links") or []),
                                reference_links=list(detail.get("reference_links") or []),
                                harvested_links=list(detail.get("harvested_links") or []),
                                reference_number=str(detail.get("reference_number") or detail.get("notice_number") or ""),
                                notice_subtype=str(detail.get("notice_subtype") or ""),
                                application_email=str(detail.get("application_email") or ""),
                                closing_time=str(detail.get("closing_time") or ""),
                                issuing_organization=str(detail.get("issuing_organization") or org),
                                issuer_type=str(detail.get("issuer_type") or "unknown"),
                                work_type=classify_work_type(final_title, page_text) if final_type == "tender" else "",
                                apply_route=str(detail.get("apply_route") or "none"),
                                priority_rank=int(detail.get("priority_rank") or 3),
                                access_note=str(detail.get("access_note") or ""),
                            )
                        )

                    # Sort by priority_rank (1=direct, 2=portal, 3=none) then freshness BEFORE per-source cap
                    src_discovered = prioritize_items_for_quota(src_discovered, limit=headroom)
                    discovered.extend(src_discovered)
                    kept = len(src_discovered)
                    stat.links_found = kept
                    if kept == 0 and candidates and not stat.last_error:
                        if stat.skipped_old > 0:
                            stat.last_error = f"All {stat.skipped_old} listings were older than {max_age_days} day(s)"
                        else:
                            stat.last_error = (
                                f"{len(candidates)} links found but none looked like a vacancy page "
                                f"({not_listing} rejected as non-listing pages)"
                            )
                except Exception as exc:
                    all_stats.append(
                        SourceRunStat(
                            source_id=src.get("id", "unknown"),
                            name=src.get("name", "Unknown Source"),
                            tier=int(src.get("tier", 2)),
                            type=item_type,
                            url=src.get("url", ""),
                            enabled=bool(src.get("enabled", True)),
                            last_run_at=_now_iso(),
                            last_error=f"Isolated scrape error: {type(exc).__name__}: {str(exc)[:140]}",
                        )
                    )
                time.sleep(delay * 0.5)

            if only_blogs or not only or any(o.endswith("-blog") for o in only):
                try:
                    blog_items, blog_stats = scout_blog_topics(
                        max_items=blog_limit,
                        skip_http=False,
                        fetcher=fetcher,
                        existing_hashes=existing_hashes,
                        blog_category_counts=blog_category_counts,
                        evaluate_when_capped=only_blogs,
                    )
                    all_stats.extend(blog_stats)
                except Exception as blog_exc:
                    print(f"[WARN] Blog topic discovery failed (isolated): {blog_exc}")
        finally:
            fetcher.close()
    else:
        blog_items, blog_stats = scout_blog_topics(
            max_items=blog_limit,
            skip_http=True,
            existing_hashes=existing_hashes,
            blog_category_counts=blog_category_counts,
            evaluate_when_capped=only_blogs,
        )
        all_stats.extend(blog_stats)

    if allow_offline_fallback and not discovered and not only_blogs:
        discovered.extend(_build_offline_test_fixtures())

    results = list(discovered)
    results.extend(blog_items)
    return results, all_stats

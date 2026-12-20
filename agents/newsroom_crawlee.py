"""
Decoupled Crawlee + Tesseract OCR + MIT Preeti-to-Unicode newsroom ingest script.

Usage:
  python agents/newsroom_crawlee.py --dry-run --limit 2
  python agents/newsroom_crawlee.py --limit 3 --only lok-sewa-aayog

Secrets (live mode only; never logged):
  FIREBASE_SERVICE_ACCOUNT_JSON  JSON string (or path) of Firebase Admin service account
  GEMINI_API_KEY                 Optional LLM key for enrichment
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import logging
import os
import re
import sys
import tempfile
import time
from dataclasses import asdict, dataclass, field
from datetime import timedelta
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urljoin, urlparse

import yaml
from bs4 import BeautifulSoup
from crawlee import Request
from crawlee.crawlers import BeautifulSoupCrawler, BeautifulSoupCrawlingContext

AGENTS_DIR = Path(__file__).resolve().parent
if str(AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(AGENTS_DIR))

import config  # noqa: E402
from dateparse import extract_deadline, normalize_ad_or_bs_date  # noqa: E402
from extraction_prompts import validate_extracted_links  # noqa: E402
from link_extractor import extract_links_from_html  # noqa: E402
from metadata_extractor import extract_notice_metadata  # noqa: E402
from ocr_notice import AGENTS_TMP_DIR, ensure_tmp_dir  # noqa: E402
from pdf_extract import HybridPdfResult, extract_pdf_hybrid  # noqa: E402
from preeti_convert import convert_preeti_if_needed  # noqa: E402

logger = logging.getLogger("newsroom_crawlee")

SOURCES_YAML_PATH = AGENTS_DIR / "sources.yaml"
DRY_RUN_SUMMARY_PATH = AGENTS_TMP_DIR / "newsroom_crawlee_summary.json"

_REQ_HEADING_RE = re.compile(
    r"(?:qualification|eligibility|requirement|criteria|minimum|education|योग्यता|आवश्यकता)",
    re.IGNORECASE,
)
_RESP_HEADING_RE = re.compile(
    r"(?:responsibilit|duties|role|scope of work|tasks|काम|जिम्मेवारी)",
    re.IGNORECASE,
)


@dataclass
class IngestItem:
    source_id: str
    source_name: str
    source_url: str
    canonical_url: str
    content_hash: str
    dedupe_hash: str
    type: str
    title: str
    organization: str
    location: str
    category: str
    deadline_ad: str = ""
    deadline_bs: Optional[str] = None
    requirements: list[str] = field(default_factory=list)
    responsibilities: list[str] = field(default_factory=list)
    summary_en: str = ""
    preeti_converted: bool = False
    ocr_used: bool = False
    ocr_confidence: Optional[float] = None
    low_confidence: bool = False
    confidence_score: str = "yellow"
    confidence_notes: list[str] = field(default_factory=list)
    status: str = "pending"
    extraction_mode: str = "http"
    apply_url: str = ""
    document_links: list[dict[str, Any]] = field(default_factory=list)
    reference_links: list[dict[str, Any]] = field(default_factory=list)
    reference_number: str = ""
    notice_subtype: str = ""
    application_email: str = ""
    closing_time: str = ""
    issuing_organization: str = ""
    access_note: str = ""
    missing_apply_url: bool = False
    missing_docs: bool = False
    missing_ref_no: bool = False
    pdf_extraction_method: str = "none"
    pdf_pages_processed: int = 0
    pdf_tables_count: int = 0
    pdf_hyperlinks_count: int = 0


def compute_content_hash(title: str, organization: str, body: str) -> str:
    norm = "||".join(
        [
            config.normalize_for_hash(title),
            config.normalize_for_hash(organization),
            config.normalize_for_hash(body[:1200]),
        ]
    )
    return hashlib.sha256(norm.encode("utf-8")).hexdigest()[:24]


def looks_like_js_shell(html: str) -> bool:
    if not html or len(html.strip()) < 450:
        return True
    soup = BeautifulSoup(html, "lxml")
    text_len = len(soup.get_text(" ", strip=True))
    return text_len < 120


def extract_bullets_by_heading(text: str) -> tuple[list[str], list[str]]:
    """Extract `requirements` and `responsibilities` bullet lists matching writer_seo.py schema."""
    requirements: list[str] = []
    responsibilities: list[str] = []
    section: Optional[str] = None

    for raw_line in text.splitlines():
        line = raw_line.strip(" \t•-*–—")
        if not line:
            continue
        if _REQ_HEADING_RE.search(line) and len(line) < 90:
            section = "req"
            continue
        if _RESP_HEADING_RE.search(line) and len(line) < 90:
            section = "resp"
            continue
        if len(line) < 8 or len(line) > 260:
            continue
        if section == "req" and len(requirements) < 12:
            requirements.append(line)
        elif section == "resp" and len(responsibilities) < 12:
            responsibilities.append(line)

    return requirements, responsibilities


def load_sources(only_ids: Optional[set[str]] = None) -> list[dict[str, Any]]:
    if not SOURCES_YAML_PATH.is_file():
        return []
    raw = yaml.safe_load(SOURCES_YAML_PATH.read_text(encoding="utf-8")) or {}
    sources = [s for s in raw.get("sources", []) if s.get("enabled", True)]
    sources = [s for s in sources if s.get("type") in ("job", "tender", "blog")]
    if only_ids:
        sources = [s for s in sources if s.get("id") in only_ids]
    return sources


def validate_live_credentials() -> str:
    """
    Read FIREBASE_SERVICE_ACCOUNT_JSON strictly from environment.
    Fail fast with a clear message if missing; never log the secret value.
    """
    sa_json = (os.environ.get("FIREBASE_SERVICE_ACCOUNT_JSON") or "").strip()
    if not sa_json:
        raise RuntimeError(
            "Missing required secret FIREBASE_SERVICE_ACCOUNT_JSON. "
            "Set it via GitHub Secrets or run with --dry-run."
        )
    return sa_json


def stage_items_to_firestore(items: list[IngestItem], sa_json: str) -> int:
    """Stage deduplicated items into Firestore `drafts` using firebase-admin."""
    import firebase_admin
    from firebase_admin import credentials, firestore

    if not firebase_admin._apps:
        if sa_json.startswith("{"):
            cred = credentials.Certificate(json.loads(sa_json))
        else:
            cred = credentials.Certificate(sa_json)
        firebase_admin.initialize_app(cred)

    db = firestore.client(database_id=config.DEFAULT_DATABASE_ID)
    staged = 0
    for item in items:
        doc_id = config.compute_canonical_doc_id(
            item.type, item.source_url, item.title, item.organization, item.deadline_ad
        )
        payload: dict[str, Any] = {
            "type": item.type,
            "status": "pending",
            "confidence_score": item.confidence_score,
            "confidence_notes": item.confidence_notes,
            "source_url": item.source_url,
            "source_name": item.source_name,
            "dedupe_hash": item.dedupe_hash,
            "title": item.title,
            "organization": item.organization,
            "location": item.location,
            "category": item.category,
            "deadline_ad": item.deadline_ad,
            "deadline_bs": item.deadline_bs,
            "summary_en": item.summary_en,
            "requirements": item.requirements,
            "responsibilities": item.responsibilities,
            "slug": config.slugify(item.title),
            "missing_apply_url": item.missing_apply_url,
            "missing_docs": item.missing_docs,
            "missing_ref_no": item.missing_ref_no,
            "ocr_low_confidence": item.low_confidence,
        }
        if item.apply_url:
            payload["apply_url"] = item.apply_url
        if item.document_links:
            payload["document_links"] = item.document_links[:20]
        if item.reference_links:
            payload["reference_links"] = item.reference_links[:20]
        if item.reference_number:
            payload["reference_number"] = item.reference_number
            payload["notice_number"] = item.reference_number
        if item.notice_subtype:
            payload["notice_subtype"] = item.notice_subtype
        if item.application_email:
            payload["application_email"] = item.application_email
        if item.closing_time:
            payload["closing_time"] = item.closing_time
        if item.issuing_organization:
            payload["issuing_organization"] = item.issuing_organization
        if item.access_note:
            payload["access_note"] = item.access_note
        if item.pdf_pages_processed > 0 or item.pdf_extraction_method != "none":
            payload["pdf_extraction_method"] = item.pdf_extraction_method
            payload["pdf_pages_processed"] = item.pdf_pages_processed
            payload["pdf_tables_count"] = item.pdf_tables_count
            payload["pdf_hyperlinks_count"] = item.pdf_hyperlinks_count
        db.collection("drafts").document(doc_id).set(payload, merge=True)
        staged += 1
    return staged


async def fetch_with_playwright_details(
    url: str, timeout_ms: int = 20000
) -> tuple[str, Optional[int], str, int]:
    """Playwright fallback used only for SPA / bot-blocked portals, returning (html, status, final_url, ms)."""
    t0 = time.monotonic()
    try:
        from playwright.async_api import async_playwright
    except Exception:
        return "", None, url, int((time.monotonic() - t0) * 1000)
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True)
            try:
                page = await browser.new_page()
                resp = await page.goto(url, wait_until="domcontentloaded", timeout=timeout_ms)
                await page.wait_for_timeout(1200)
                status = resp.status if resp is not None else None
                final_url = page.url or url
                content = await page.content()
                return content, status, final_url, int((time.monotonic() - t0) * 1000)
            finally:
                await browser.close()
    except Exception as exc:
        logger.warning("Playwright fallback failed for %s: %s", url, type(exc).__name__)
        return "", None, url, int((time.monotonic() - t0) * 1000)


async def fetch_with_playwright_fallback(url: str, timeout_ms: int = 20000) -> str:
    """Playwright fallback used only for SPA / bot-blocked portals."""
    content, _, _, _ = await fetch_with_playwright_details(url, timeout_ms=timeout_ms)
    return content


def _extract_detail_body(html: str, url: str, source: dict[str, Any]) -> str:
    """Extract clean full-length Markdown from the detail container, stopping before Similar Jobs/Share/footer."""
    from scout import _html_to_markdown

    soup = BeautifulSoup(html or "", "lxml")
    for tag in soup.select(
        "script, style, noscript, svg, nav, footer, aside, "
        ".similar-jobs, [class*='similar-job'], [class*='related-job'], "
        "[class*='share'], [class*='social'], [id*='cookie'], [class*='cookie']"
    ):
        tag.decompose()

    detail_sel = source.get("detail_container_selector") or ""
    main_node = None
    if detail_sel:
        for sel in [s.strip() for s in detail_sel.split(",") if s.strip()]:
            cand = soup.select_one(sel)
            if cand is not None and len(cand.get_text(" ", strip=True)) >= 250:
                main_node = cand
                break
    if main_node is None:
        for sel in (".job-details", ".job-detail", "main", "article", "#content", ".content"):
            cand = soup.select_one(sel)
            if cand is not None and len(cand.get_text(" ", strip=True)) >= 200:
                main_node = cand
                break
    if main_node is None:
        main_node = soup.body or soup
    return _html_to_markdown(main_node, base_url=url)


def process_notice_content(
    *,
    source: dict[str, Any],
    url: str,
    title: str,
    raw_text: str,
    extraction_mode: str,
    html: str = "",
    ocr_confidence: Optional[float] = None,
    ocr_low_confidence: bool = False,
    pdf_result: Optional[HybridPdfResult] = None,
) -> IngestItem:
    converted_title, title_preeti = convert_preeti_if_needed(title)
    converted_body, body_preeti = convert_preeti_if_needed(raw_text)
    preeti_used = title_preeti or body_preeti or bool(pdf_result and pdf_result.preeti_converted)

    detail_sel = source.get("detail_container_selector", "")
    if html and (not raw_text or len(raw_text) > len(html) * 0.1):
        clean_md = _extract_detail_body(html, url, source)
        if clean_md:
            converted_body, md_preeti = convert_preeti_if_needed(clean_md)
            preeti_used = preeti_used or md_preeti

    if pdf_result is not None and pdf_result.text and not converted_body.strip():
        converted_body = pdf_result.text

    harvest = extract_links_from_html(
        html,
        url,
        ocr_text=converted_body if extraction_mode in ("ocr", "pdfplumber", "hybrid") else "",
        detail_selector=detail_sel,
    )
    if pdf_result is not None and pdf_result.harvest is not None:
        seen_cand_urls = {c.url.rstrip("/") for c in harvest.candidates}
        for c in pdf_result.harvest.candidates:
            if c.url.rstrip("/") not in seen_cand_urls:
                seen_cand_urls.add(c.url.rstrip("/"))
                harvest.candidates.append(c)
                if c.kind == "document":
                    harvest.document_links.append(c)
                elif c.kind == "reference":
                    harvest.reference_links.append(c)
        if not harvest.apply_url and pdf_result.harvest.apply_url:
            harvest.apply_url = pdf_result.harvest.apply_url
        for em in pdf_result.harvest.emails:
            if em not in harvest.emails:
                harvest.emails.append(em)

    validated_links = validate_extracted_links(
        proposed_apply_url=harvest.apply_url,
        proposed_document_links=[d.to_dict() for d in harvest.document_links],
        proposed_reference_links=[r.to_dict() for r in harvest.reference_links],
        harvest=harvest,
        original_source_url=url,
    )
    org = source.get("default_organization") or source.get("name", "Nepal Organization")
    meta = extract_notice_metadata(
        title=converted_title,
        raw_text=converted_body,
        html=html,
        default_organization=org,
    )

    dl_res = extract_deadline(converted_body)
    dl_ad, dl_bs = dl_res.deadline_ad, dl_res.deadline_bs
    today_iso = config.today_nepal_ad().isoformat()
    if not dl_res.anchored and dl_ad == today_iso:
        dl_ad = ""
        dl_bs = None
    if dl_ad and not dl_bs:
        dl_bs = config.ad_to_bs_iso(dl_ad)

    reqs, resps = extract_bullets_by_heading(converted_body)
    canonical = config.normalize_url(url)
    c_hash = compute_content_hash(converted_title, org, converted_body)
    d_hash = config.compute_dedupe_hash(converted_title, org, dl_ad)

    apply_url = str(validated_links["apply_url"] or "")
    doc_links = list(validated_links["document_links"] or [])
    ref_links = list(validated_links["reference_links"] or [])
    app_email = meta.application_email or (harvest.emails[0] if harvest.emails else "")
    missing_apply = source.get("type") in ("job", "tender") and not bool(apply_url or app_email)
    missing_docs = source.get("type") == "tender" and not bool(doc_links)
    missing_ref = source.get("type") == "tender" and not bool(meta.reference_number)

    eff_ocr_conf = pdf_result.ocr_confidence if pdf_result is not None else ocr_confidence
    eff_low_conf = pdf_result.low_confidence if pdf_result is not None else ocr_low_confidence
    eff_ocr_used = (pdf_result.ocr_pages > 0) if pdf_result is not None else (ocr_confidence is not None)

    notes: list[str] = []
    conf_score = "green" if source.get("trusted") else "yellow"
    if preeti_used:
        notes.append("Preeti-to-Unicode conversion applied")
    if pdf_result is not None and pdf_result.error:
        notes.append(f"PDF extraction note: {pdf_result.error}")
    if eff_ocr_conf is not None:
        notes.append(f"Tesseract OCR mean confidence: {eff_ocr_conf:.1f}%")
    if harvest.access_note:
        notes.append(harvest.access_note)
    if missing_apply or missing_docs or missing_ref:
        if conf_score == "green":
            conf_score = "yellow"
        missing_parts = [
            name
            for name, flag in (
                ("apply_url", missing_apply),
                ("document_links", missing_docs),
                ("reference_number", missing_ref),
            )
            if flag
        ]
        notes.append(f"Missing critical fields: {', '.join(missing_parts)}")
    if eff_low_conf:
        conf_score = "red"
        notes.append("Low OCR/PDF confidence — flagged for /admin/review-queue")

    return IngestItem(
        source_id=source.get("id", ""),
        source_name=source.get("name", ""),
        source_url=url,
        canonical_url=canonical,
        content_hash=c_hash,
        dedupe_hash=d_hash,
        type=source.get("type", "job"),
        title=converted_title.strip()[:160],
        organization=org,
        location=config.normalize_nepal_location(source.get("default_location", "Kathmandu")),
        category=source.get("default_category", "Other"),
        deadline_ad=dl_ad,
        deadline_bs=dl_bs,
        requirements=reqs,
        responsibilities=resps,
        summary_en=converted_body.strip()[:15000],
        preeti_converted=preeti_used,
        ocr_used=eff_ocr_used,
        ocr_confidence=eff_ocr_conf,
        low_confidence=eff_low_conf,
        confidence_score=conf_score,
        confidence_notes=notes,
        status="pending",
        extraction_mode=extraction_mode,
        apply_url=apply_url,
        document_links=doc_links,
        reference_links=ref_links,
        reference_number=meta.reference_number,
        notice_subtype=meta.notice_subtype,
        application_email=app_email,
        closing_time=meta.closing_time,
        issuing_organization=meta.issuing_organization or org,
        access_note=harvest.access_note,
        missing_apply_url=missing_apply,
        missing_docs=missing_docs,
        missing_ref_no=missing_ref,
        pdf_extraction_method=pdf_result.extraction_method if pdf_result else "none",
        pdf_pages_processed=pdf_result.pages_processed if pdf_result else 0,
        pdf_tables_count=pdf_result.tables_count if pdf_result else 0,
        pdf_hyperlinks_count=len(pdf_result.hyperlinks) if pdf_result else 0,
    )


_BLOCKED_CRAWL_HOSTS = (
    "statcounter.com",
    "google-analytics.com",
    "googletagmanager.com",
    "googlesyndication.com",
    "doubleclick.net",
    "facebook.com",
    "fb.com",
    "twitter.com",
    "x.com",
    "youtube.com",
    "youtu.be",
    "instagram.com",
    "linkedin.com",
    "t.me",
    "wa.me",
    "whatsapp.com",
    "viber.com",
    "addtoany.com",
    "sharethis.com",
    "hotjar.com",
    "clarity.ms",
)

_NON_DETAIL_PATH_RE = re.compile(
    r"(?:^|/)(?:search|jobseeker|login|signin|sign-in|register|signup|sign-up|"
    r"account|profile|employer-zone|privacy|terms|cookie|contact|about|faq)(?:/|$|\?)",
    re.IGNORECASE,
)


def _same_site_host(candidate_host: str, base_host: str) -> bool:
    c = (candidate_host or "").lower().removeprefix("www.")
    b = (base_host or "").lower().removeprefix("www.")
    if not c or not b:
        return False
    return c == b or c.endswith(f".{b}") or b.endswith(f".{c}")


def is_valid_detail_url(
    candidate_url: str,
    source: dict[str, Any],
    start_url: str,
) -> bool:
    """Return True only if candidate_url is a real detail/notice URL, never a homepage, search, login, or tracker."""
    if not candidate_url:
        return False
    low = candidate_url.strip().lower()
    if not low.startswith(("http://", "https://")):
        return False
    try:
        parsed = urlparse(candidate_url)
        start_parsed = urlparse(start_url) if start_url else None
    except Exception:
        return False

    host = (parsed.hostname or "").lower()
    if not host or any(host == bh or host.endswith(f".{bh}") for bh in _BLOCKED_CRAWL_HOSTS):
        return False

    if start_parsed and not source.get("allow_external_detail"):
        if not _same_site_host(host, start_parsed.hostname or ""):
            return False

    # Reject bare homepages and start URL itself
    if parsed.path in ("", "/") and not parsed.fragment:
        # Only allow root path if it has a meaningful non-search query param like ?id=123
        if not parsed.query or "q=" in parsed.query.lower():
            return False
    if start_url and config.normalize_url(candidate_url) == config.normalize_url(start_url):
        return False

    # Reject non-detail routes (/search, /jobseeker, /login, /register, /account, etc.)
    path_and_query = parsed.path + (f"?{parsed.query}" if parsed.query else "")
    if _NON_DETAIL_PATH_RE.search(path_and_query):
        return False

    exclude_pats = source.get("url_exclude_patterns") or []
    if exclude_pats and any(str(p).lower() in low for p in exclude_pats):
        return False

    include_regex = source.get("url_include_regex")
    if include_regex:
        try:
            if not re.search(include_regex, candidate_url, re.IGNORECASE):
                return False
        except re.error:
            pass

    include_pats = source.get("url_include_patterns") or []
    if include_pats and not any(str(p).lower() in low for p in include_pats):
        return False

    return True


def extract_detail_urls_with_stats(
    soup: BeautifulSoup,
    base_url: str,
    source: dict[str, Any],
    limit: int,
) -> tuple[list[str], dict[str, int]]:
    """Discover detail/notice URLs and return (urls, link_filter_stats)."""
    anchor_links_found = len(soup.select("a[href]"))
    containers: list[Any] = []
    list_sel = source.get("list_container_selector")
    if list_sel:
        containers = soup.select(list_sel)
    if not containers:
        containers = [soup]

    link_sel = source.get("link_selector") or "a[href]"
    kept_after_link_selector = 0
    dropped_allowlist = 0
    dropped_duplicate = 0
    pdfs_found = 0
    links: list[str] = []
    seen: set[str] = set()

    for container in containers:
        matched = container.select(link_sel)
        kept_after_link_selector += len(matched)
        anchors = matched or container.select("a[href]")
        for a in anchors:
            href = (a.get("href") or "").strip()
            if not href or href.startswith(("#", "javascript:", "mailto:", "tel:")):
                continue
            full = urljoin(base_url, href)
            if not is_valid_detail_url(full, source, base_url):
                dropped_allowlist += 1
                continue
            norm = config.normalize_url(full)
            if norm in seen:
                dropped_duplicate += 1
                continue
            seen.add(norm)
            if full.lower().split("?", 1)[0].endswith(".pdf"):
                pdfs_found += 1
            links.append(full)
            if len(links) >= limit:
                return links, {
                    "anchor_links_found": anchor_links_found,
                    "kept_after_link_selector": kept_after_link_selector,
                    "dropped_allowlist": dropped_allowlist,
                    "dropped_duplicate": dropped_duplicate,
                    "pdfs_found": pdfs_found,
                }
    return links, {
        "anchor_links_found": anchor_links_found,
        "kept_after_link_selector": kept_after_link_selector,
        "dropped_allowlist": dropped_allowlist,
        "dropped_duplicate": dropped_duplicate,
        "pdfs_found": pdfs_found,
    }


def extract_detail_urls_from_soup(
    soup: BeautifulSoup,
    base_url: str,
    source: dict[str, Any],
    limit: int,
) -> list[str]:
    """Discover detail/notice URLs inside listing containers, filtering out noise/navigation/trackers."""
    links, _ = extract_detail_urls_with_stats(soup, base_url, source, limit)
    return links


def _extract_page_preview(html: str) -> tuple[str, str]:
    """Return (page_title, first_300_chars_of_visible_text) for zero-item diagnostics."""
    if not html:
        return "", ""
    soup = BeautifulSoup(html, "lxml")
    title_el = soup.find(["title", "h1"])
    page_title = " ".join(title_el.get_text(" ", strip=True).split())[:200] if title_el else ""
    for tag in soup.select("script, style, noscript"):
        tag.decompose()
    text = " ".join(soup.get_text(" ", strip=True).split())
    return page_title, text[:300]


def classify_zero_reason(stats: dict[str, Any]) -> Optional[str]:
    """Classify why a source ended with 0 staged items."""
    if int(stats.get("items_staged") or 0) > 0:
        return None

    http_status = stats.get("http_status")
    error = stats.get("error")
    response_bytes = int(stats.get("response_bytes") or 0)
    anchor_links_found = int(stats.get("anchor_links_found") or 0)
    kept_after_link_selector = int(stats.get("kept_after_link_selector") or 0)
    detail_urls_selected = int(stats.get("detail_urls_selected") or 0)
    detail_pages_fetched = int(stats.get("detail_pages_fetched") or 0)
    detail_fetch_errors = int(stats.get("detail_fetch_errors") or 0)
    dropped = stats.get("dropped_by_filter") or {}
    dropped_age = int(dropped.get("age") or 0)
    dropped_dup = int(dropped.get("duplicate") or 0)
    dropped_empty = int(dropped.get("empty_body") or 0)

    if (isinstance(http_status, int) and http_status >= 400) or (
        error and detail_pages_fetched == 0
    ):
        return "blocked_or_http_error"

    if response_bytes == 0 or (
        anchor_links_found == 0
        and not (stats.get("page_text_preview") or "").strip()
    ):
        return "empty_page"

    if anchor_links_found == 0 or kept_after_link_selector == 0 or detail_urls_selected == 0:
        if dropped_dup > 0 and detail_urls_selected == 0 and dropped_age == 0:
            return "all_duplicates"
        return "no_matching_links"

    if dropped_age > 0 and dropped_age >= detail_pages_fetched:
        return "all_filtered_by_age"

    if dropped_dup > 0 and (dropped_dup >= detail_pages_fetched or detail_pages_fetched > 0):
        return "all_duplicates"

    if detail_fetch_errors > 0 or detail_pages_fetched == 0 or dropped_empty > 0:
        return "detail_fetch_failed"

    return "unknown"


async def crawl_sources(
    sources: list[dict[str, Any]],
    *,
    per_source_limit: int = 2,
) -> tuple[list[IngestItem], list[dict[str, Any]]]:
    seen_urls: set[str] = set()
    seen_hashes: set[str] = set()
    collected: list[IngestItem] = []
    source_stats: list[dict[str, Any]] = []
    ensure_tmp_dir()

    for src in sources:
        src_url = src.get("url", "")
        if not src_url:
            continue
        src_items: list[IngestItem] = []
        mode = "playwright" if src.get("render") == "js" else "http"
        error_msg: Optional[str] = None

        main_http_status: Optional[int] = None
        main_final_url: str = src_url
        main_fetch_time_ms: int = 0
        main_response_bytes: int = 0
        main_html: str = ""
        anchor_links_found = 0
        kept_after_link_selector = 0
        detail_urls_selected = 0
        detail_pages_fetched = 0
        detail_fetch_errors = 0
        pdfs_found = 0
        dropped_age = 0
        dropped_duplicate = 0
        dropped_allowlist = 0
        dropped_empty_body = 0

        if mode == "http":
            crawler = BeautifulSoupCrawler(
                max_requests_per_crawl=max(2, per_source_limit + 2),
                request_handler_timeout=timedelta(seconds=20),
            )
            source_ref = src

            @crawler.router.default_handler
            async def handle_page(context: BeautifulSoupCrawlingContext) -> None:
                nonlocal mode, main_http_status, main_final_url, main_fetch_time_ms
                nonlocal main_response_bytes, main_html, anchor_links_found
                nonlocal kept_after_link_selector, detail_urls_selected, detail_pages_fetched
                nonlocal detail_fetch_errors, pdfs_found, dropped_duplicate
                nonlocal dropped_allowlist, dropped_empty_body

                html = str(context.soup)
                is_listing = bool(context.request.user_data.get("is_listing")) or not is_valid_detail_url(
                    context.request.url, source_ref, src_url
                )
                if is_listing:
                    http_resp = getattr(context, "http_response", None)
                    if http_resp is not None and getattr(http_resp, "status_code", None) is not None:
                        main_http_status = int(http_resp.status_code)
                    main_final_url = str(
                        getattr(context.request, "loaded_url", None) or context.request.url or src_url
                    )
                    main_html = html
                    main_response_bytes = len(html.encode("utf-8", errors="replace"))

                    if looks_like_js_shell(html):
                        mode = "playwright-fallback"
                        return
                    detail_urls, link_stats = extract_detail_urls_with_stats(
                        context.soup, context.request.url, source_ref, per_source_limit
                    )
                    anchor_links_found = link_stats["anchor_links_found"]
                    kept_after_link_selector = link_stats["kept_after_link_selector"]
                    dropped_allowlist += link_stats["dropped_allowlist"]
                    dropped_duplicate += link_stats["dropped_duplicate"]
                    pdfs_found += link_stats["pdfs_found"]
                    detail_urls_selected = len(detail_urls)
                    if detail_urls:
                        await context.add_requests(
                            [Request.from_url(u, user_data={"is_listing": False}) for u in detail_urls]
                        )
                    return

                if len(src_items) >= per_source_limit:
                    return
                detail_pages_fetched += 1
                if context.request.url.lower().split("?", 1)[0].endswith(".pdf"):
                    import httpx

                    pdf_tmp = Path(tempfile.mkdtemp(prefix="pdf_", dir=str(AGENTS_TMP_DIR)))
                    pdf_file = pdf_tmp / "notice.pdf"
                    try:
                        resp = httpx.get(context.request.url, timeout=20.0, follow_redirects=True)
                        resp.raise_for_status()
                        pdf_file.write_bytes(resp.content)
                        pdf_res = extract_pdf_hybrid(pdf_file, page_url=context.request.url)
                        if not (pdf_res.text or "").strip():
                            dropped_empty_body += 1
                            return
                        item = process_notice_content(
                            source=source_ref,
                            url=context.request.url,
                            title=source_ref.get("name", "PDF Notice"),
                            raw_text=pdf_res.text or "",
                            extraction_mode=pdf_res.extraction_method if pdf_res.extraction_method != "none" else "ocr",
                            ocr_confidence=pdf_res.ocr_confidence,
                            ocr_low_confidence=pdf_res.low_confidence,
                            pdf_result=pdf_res,
                        )
                    except Exception:
                        detail_fetch_errors += 1
                        return
                    finally:
                        import shutil

                        shutil.rmtree(pdf_tmp, ignore_errors=True)
                else:
                    title_el = context.soup.find(["h1", "h2", "title"])
                    title = title_el.get_text(" ", strip=True) if title_el else "Untitled Notice"
                    body_text = context.soup.get_text("\n", strip=True)
                    if not body_text.strip():
                        dropped_empty_body += 1
                        return
                    item = process_notice_content(
                        source=source_ref,
                        url=context.request.url,
                        title=title,
                        raw_text=body_text,
                        extraction_mode="http",
                        html=html,
                    )
                pdfs_found += sum(
                    1
                    for d in item.document_links
                    if str(d.get("url", "")).lower().split("?", 1)[0].endswith(".pdf")
                )
                if item.canonical_url in seen_urls or item.content_hash in seen_hashes:
                    dropped_duplicate += 1
                    return
                seen_urls.add(item.canonical_url)
                seen_hashes.add(item.content_hash)
                src_items.append(item)

            t_crawl = time.monotonic()
            try:
                await crawler.run([Request.from_url(src_url, user_data={"is_listing": True})])
            except Exception as exc:
                error_msg = f"{type(exc).__name__}: {exc}"
            main_fetch_time_ms = int((time.monotonic() - t_crawl) * 1000)

        if mode.startswith("playwright") and not src_items:
            listing_html, pw_status, pw_final_url, pw_ms = await fetch_with_playwright_details(src_url)
            if pw_status is not None or main_http_status is None:
                main_http_status = pw_status
            if pw_final_url:
                main_final_url = pw_final_url
            if pw_ms:
                main_fetch_time_ms = pw_ms
            if listing_html:
                main_html = listing_html
                main_response_bytes = len(listing_html.encode("utf-8", errors="replace"))
                listing_soup = BeautifulSoup(listing_html, "lxml")
                detail_urls, link_stats = extract_detail_urls_with_stats(
                    listing_soup, src_url, src, per_source_limit
                )
                anchor_links_found = link_stats["anchor_links_found"]
                kept_after_link_selector = link_stats["kept_after_link_selector"]
                dropped_allowlist += link_stats["dropped_allowlist"]
                dropped_duplicate += link_stats["dropped_duplicate"]
                pdfs_found += link_stats["pdfs_found"]
                detail_urls_selected = len(detail_urls)
                for detail_url in detail_urls:
                    if len(src_items) >= per_source_limit:
                        break
                    detail_pages_fetched += 1
                    detail_html, detail_status, _, _ = await fetch_with_playwright_details(detail_url)
                    if not detail_html or (detail_status is not None and detail_status >= 400):
                        detail_fetch_errors += 1
                        continue
                    soup = BeautifulSoup(detail_html, "lxml")
                    title_el = soup.find(["h1", "h2", "title"])
                    title = title_el.get_text(" ", strip=True) if title_el else src.get("name", "Notice")
                    body_text = soup.get_text("\n", strip=True)
                    if len(body_text) <= 100:
                        dropped_empty_body += 1
                        continue
                    item = process_notice_content(
                        source=src,
                        url=detail_url,
                        title=title,
                        raw_text=body_text,
                        extraction_mode=mode,
                        html=detail_html,
                    )
                    pdfs_found += sum(
                        1
                        for d in item.document_links
                        if str(d.get("url", "")).lower().split("?", 1)[0].endswith(".pdf")
                    )
                    if item.canonical_url not in seen_urls and item.content_hash not in seen_hashes:
                        seen_urls.add(item.canonical_url)
                        seen_hashes.add(item.content_hash)
                        src_items.append(item)
                    else:
                        dropped_duplicate += 1

        staged_count = len(src_items[:per_source_limit])
        collected.extend(src_items[:per_source_limit])

        stat_entry: dict[str, Any] = {
            "source_id": src.get("id"),
            "mode": mode,
            "items_staged": staged_count,
            "error": error_msg,
            "http_status": main_http_status,
            "final_url": main_final_url,
            "fetch_time_ms": main_fetch_time_ms,
            "response_bytes": main_response_bytes,
            "anchor_links_found": anchor_links_found,
            "kept_after_link_selector": kept_after_link_selector,
            "detail_urls_selected": detail_urls_selected,
            "dropped_by_filter": {
                "age": dropped_age,
                "duplicate": dropped_duplicate,
                "allowlist": dropped_allowlist,
                "empty_body": dropped_empty_body,
            },
            "detail_pages_fetched": detail_pages_fetched,
            "detail_fetch_errors": detail_fetch_errors,
            "pdfs_found": pdfs_found,
        }

        if staged_count == 0:
            page_title, page_text_preview = _extract_page_preview(main_html)
            stat_entry["page_title"] = page_title
            stat_entry["page_text_preview"] = page_text_preview
            zero_reason = classify_zero_reason(stat_entry)
            stat_entry["zero_reason"] = zero_reason
        else:
            stat_entry["zero_reason"] = None

        host_label = urlparse(src_url).hostname or str(src.get("id") or "unknown")
        status_label = str(main_http_status) if main_http_status is not None else "ERR"
        if stat_entry["zero_reason"]:
            logger.warning(
                "WARNING: %s (%s): HTTP %s, %d links, zero_reason=%s",
                host_label,
                src.get("id"),
                status_label,
                anchor_links_found,
                stat_entry["zero_reason"],
            )
        else:
            logger.info(
                "%s (%s): HTTP %s, %d links, staged=%d",
                host_label,
                src.get("id"),
                status_label,
                anchor_links_found,
                staged_count,
            )

        source_stats.append(stat_entry)

    return collected, source_stats


def deduplicate_items(items: list[IngestItem]) -> list[IngestItem]:
    """Deduplicate by canonical URL and content hash."""
    seen_urls: set[str] = set()
    seen_hashes: set[str] = set()
    unique: list[IngestItem] = []
    for item in items:
        if item.canonical_url in seen_urls or item.content_hash in seen_hashes:
            continue
        seen_urls.add(item.canonical_url)
        seen_hashes.add(item.content_hash)
        unique.append(item)
    return unique


def build_ingest_summary(
    *,
    dry_run: bool,
    limit: int,
    sources_checked: int,
    items: list[IngestItem],
    stats: list[dict[str, Any]],
) -> dict[str, Any]:
    """Build summary JSON dict including warnings for any enabled source with 0 staged items."""
    warnings: list[str] = []
    for s in stats:
        if int(s.get("items_staged") or 0) == 0:
            warnings.append(
                f"{s.get('source_id')}: staged 0 items "
                f"(HTTP {s.get('http_status')}, zero_reason={s.get('zero_reason')})"
            )
    return {
        "dry_run": dry_run,
        "limit": limit,
        "sources_checked": sources_checked,
        "items_count": len(items),
        "warnings": warnings,
        "source_stats": stats,
        "items": [asdict(i) for i in items],
    }


def main(argv: Optional[list[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="JobsGhar Crawlee + OCR + Preeti newsroom ingest")
    parser.add_argument("--dry-run", action="store_true", help="Write summary to agents/tmp/ without mutating Firestore")
    parser.add_argument("--limit", type=int, default=2, help="Max items per source (default: 2)")
    parser.add_argument("--only", type=str, default="", help="Comma-separated source IDs")
    parser.add_argument("--max-sources", type=int, default=3, help="Max enabled sources to crawl per run")
    args = parser.parse_args(argv)

    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")

    sa_json = ""
    if not args.dry_run:
        try:
            sa_json = validate_live_credentials()
        except RuntimeError as exc:
            logger.error("%s", exc)
            return 2

    only_ids = {s.strip() for s in args.only.split(",") if s.strip()} or None
    sources = load_sources(only_ids=only_ids)[: max(1, args.max_sources)]

    # Isolate Crawlee's local storage directory inside agents/tmp/
    ensure_tmp_dir()
    crawlee_dir = Path(tempfile.mkdtemp(prefix="crawlee_", dir=str(AGENTS_TMP_DIR)))
    os.environ["CRAWLEE_STORAGE_DIR"] = str(crawlee_dir)

    items, stats = asyncio.run(crawl_sources(sources, per_source_limit=max(1, args.limit)))
    items = deduplicate_items(items)

    summary = build_ingest_summary(
        dry_run=args.dry_run,
        limit=args.limit,
        sources_checked=len(sources),
        items=items,
        stats=stats,
    )
    if summary["warnings"]:
        for w in summary["warnings"]:
            logger.warning("WARNING: %s", w)

    if args.dry_run:
        DRY_RUN_SUMMARY_PATH.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
        logger.info("Dry run complete: %d items written to %s", len(items), DRY_RUN_SUMMARY_PATH)
        return 0

    staged = stage_items_to_firestore(items, sa_json)
    logger.info("Live ingest complete: %d drafts staged to Firestore", staged)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

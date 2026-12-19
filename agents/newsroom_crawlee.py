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
from dataclasses import asdict, dataclass, field
from datetime import timedelta
from pathlib import Path
from typing import Any, Optional
from urllib.parse import urljoin

import yaml
from bs4 import BeautifulSoup
from crawlee.crawlers import BeautifulSoupCrawler, BeautifulSoupCrawlingContext

AGENTS_DIR = Path(__file__).resolve().parent
if str(AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(AGENTS_DIR))

import config  # noqa: E402
from dateparse import extract_deadline, normalize_ad_or_bs_date  # noqa: E402
from ocr_notice import AGENTS_TMP_DIR, ensure_tmp_dir, extract_text_from_scanned_pdf  # noqa: E402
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
    sources = [s for s in sources if s.get("type") in ("job", "tender")]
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
        payload = {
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
        }
        db.collection("drafts").document(doc_id).set(payload, merge=True)
        staged += 1
    return staged


async def fetch_with_playwright_fallback(url: str, timeout_ms: int = 20000) -> str:
    """Playwright fallback used only for SPA / bot-blocked portals."""
    try:
        from playwright.async_api import async_playwright
    except Exception:
        return ""
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True)
            try:
                page = await browser.new_page()
                await page.goto(url, wait_until="domcontentloaded", timeout=timeout_ms)
                await page.wait_for_timeout(1200)
                return await page.content()
            finally:
                await browser.close()
    except Exception as exc:
        logger.warning("Playwright fallback failed for %s: %s", url, type(exc).__name__)
        return ""


def process_notice_content(
    *,
    source: dict[str, Any],
    url: str,
    title: str,
    raw_text: str,
    extraction_mode: str,
    ocr_confidence: Optional[float] = None,
    ocr_low_confidence: bool = False,
) -> IngestItem:
    converted_title, title_preeti = convert_preeti_if_needed(title)
    converted_body, body_preeti = convert_preeti_if_needed(raw_text)
    preeti_used = title_preeti or body_preeti

    dl_res = extract_deadline(converted_body)
    dl_ad, dl_bs = dl_res.deadline_ad, dl_res.deadline_bs
    if dl_ad and not dl_bs:
        dl_bs = config.ad_to_bs_iso(dl_ad)

    reqs, resps = extract_bullets_by_heading(converted_body)
    org = source.get("default_organization") or source.get("name", "Nepal Organization")
    canonical = config.normalize_url(url)
    c_hash = compute_content_hash(converted_title, org, converted_body)
    d_hash = config.compute_dedupe_hash(converted_title, org, dl_ad)

    notes: list[str] = []
    conf_score = "green" if source.get("trusted") else "yellow"
    if preeti_used:
        notes.append("Preeti-to-Unicode conversion applied")
    if ocr_confidence is not None:
        notes.append(f"Tesseract OCR mean confidence: {ocr_confidence:.1f}%")
    if ocr_low_confidence:
        conf_score = "red"
        notes.append("Low OCR confidence — flagged for /admin/review-queue")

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
        summary_en=converted_body.strip()[:600],
        preeti_converted=preeti_used,
        ocr_used=ocr_confidence is not None,
        ocr_confidence=ocr_confidence,
        low_confidence=ocr_low_confidence,
        confidence_score=conf_score,
        confidence_notes=notes,
        status="pending",
        extraction_mode=extraction_mode,
    )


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

        if mode == "http":
            crawler = BeautifulSoupCrawler(
                max_requests_per_crawl=max(1, per_source_limit + 1),
                request_handler_timeout=timedelta(seconds=20),
            )
            source_ref = src

            @crawler.router.default_handler
            async def handle_page(context: BeautifulSoupCrawlingContext) -> None:
                nonlocal mode
                html = str(context.soup)
                if looks_like_js_shell(html):
                    mode = "playwright-fallback"
                    return
                if context.request.url == src_url:
                    include_pats = source_ref.get("url_include_patterns") or []
                    exclude_pats = source_ref.get("url_exclude_patterns") or []
                    links: list[str] = []
                    for a in context.soup.select(source_ref.get("link_selector") or "a[href]"):
                        href = (a.get("href") or "").strip()
                        if not href or href.startswith("#"):
                            continue
                        full = urljoin(src_url, href)
                        lower = full.lower()
                        if exclude_pats and any(p in lower for p in exclude_pats):
                            continue
                        if include_pats and not any(p in lower for p in include_pats):
                            continue
                        if full not in links:
                            links.append(full)
                        if len(links) >= per_source_limit:
                            break
                    if links:
                        await context.add_requests(links)
                else:
                    if len(src_items) >= per_source_limit:
                        return
                    if context.request.url.lower().split("?", 1)[0].endswith(".pdf"):
                        import httpx

                        pdf_tmp = Path(tempfile.mkdtemp(prefix="pdf_", dir=str(AGENTS_TMP_DIR)))
                        pdf_file = pdf_tmp / "notice.pdf"
                        try:
                            resp = httpx.get(context.request.url, timeout=20.0, follow_redirects=True)
                            resp.raise_for_status()
                            pdf_file.write_bytes(resp.content)
                            ocr_res = extract_text_from_scanned_pdf(pdf_file)
                            item = process_notice_content(
                                source=source_ref,
                                url=context.request.url,
                                title=source_ref.get("name", "Scanned Notice"),
                                raw_text=ocr_res.text or "",
                                extraction_mode="ocr",
                                ocr_confidence=ocr_res.mean_confidence,
                                ocr_low_confidence=ocr_res.low_confidence,
                            )
                        finally:
                            import shutil

                            shutil.rmtree(pdf_tmp, ignore_errors=True)
                    else:
                        title_el = context.soup.find(["h1", "h2", "title"])
                        title = title_el.get_text(" ", strip=True) if title_el else "Untitled Notice"
                        body_text = context.soup.get_text("\n", strip=True)
                        item = process_notice_content(
                            source=source_ref,
                            url=context.request.url,
                            title=title,
                            raw_text=body_text,
                            extraction_mode="http",
                        )
                    if item.canonical_url in seen_urls or item.content_hash in seen_hashes:
                        return
                    seen_urls.add(item.canonical_url)
                    seen_hashes.add(item.content_hash)
                    src_items.append(item)

            try:
                await crawler.run([src_url])
            except Exception as exc:
                error_msg = f"{type(exc).__name__}: {exc}"

        if mode.startswith("playwright") and not src_items:
            html = await fetch_with_playwright_fallback(src_url)
            if html:
                soup = BeautifulSoup(html, "lxml")
                title_el = soup.find(["h1", "h2", "title"])
                title = title_el.get_text(" ", strip=True) if title_el else src.get("name", "Notice")
                body_text = soup.get_text("\n", strip=True)
                if len(body_text) > 100:
                    item = process_notice_content(
                        source=src,
                        url=src_url,
                        title=title,
                        raw_text=body_text,
                        extraction_mode=mode,
                    )
                    if item.canonical_url not in seen_urls and item.content_hash not in seen_hashes:
                        seen_urls.add(item.canonical_url)
                        seen_hashes.add(item.content_hash)
                        src_items.append(item)

        collected.extend(src_items[:per_source_limit])
        source_stats.append(
            {
                "source_id": src.get("id"),
                "mode": mode,
                "items_staged": len(src_items[:per_source_limit]),
                "error": error_msg,
            }
        )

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

    summary = {
        "dry_run": args.dry_run,
        "limit": args.limit,
        "sources_checked": len(sources),
        "items_count": len(items),
        "source_stats": stats,
        "items": [asdict(i) for i in items],
    }

    if args.dry_run:
        DRY_RUN_SUMMARY_PATH.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
        logger.info("Dry run complete: %d items written to %s", len(items), DRY_RUN_SUMMARY_PATH)
        return 0

    staged = stage_items_to_firestore(items, sa_json)
    logger.info("Live ingest complete: %d drafts staged to Firestore", staged)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

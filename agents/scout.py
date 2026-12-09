"""Scout agent: visits listing & individual detail pages across Tier 1/2/3 Nepal sources."""

from __future__ import annotations

import json
import os
import re
import time
from datetime import timedelta
from pathlib import Path
from typing import Any
from urllib.parse import urljoin

import httpx
import yaml
from bs4 import BeautifulSoup

from config import AGENTS_DIR, ScoutItem, bs_to_ad_iso, today_nepal_ad

SOURCES_PATH = AGENTS_DIR / "sources.yaml"
DEFAULT_HEADERS = {
    "User-Agent": "JobsGharNewsroomBot/1.1 (+https://jobsghar.com; polite-crawler)",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9,ne;q=0.8",
}

AD_DATE_RE = re.compile(r"\b(202[5-9]|203[0-5])[-/.](\d{1,2})[-/.](\d{1,2})\b")
BS_DATE_RE = re.compile(r"\b(208[2-9]|209[0-5])[-/.](\d{1,2})[-/.](\d{1,2})\b")
IFB_RE = re.compile(r"\b((?:IFB|NCB|ICB|PSC|ADV|CONTRACT)[\s:/#-]*[A-Z0-9/-]{3,32})\b", re.I)
SALARY_RE = re.compile(r"(?:NPR|NRs\.?|Rs\.?)\s*[\d,]+(?:\s*[-–to]+\s*(?:NPR|NRs\.?|Rs\.?)?\s*[\d,]+)?", re.I)


def load_sources_config(path: Path = SOURCES_PATH) -> dict[str, Any]:
    with open(path, "r", encoding="utf-8") as fh:
        return yaml.safe_load(fh) or {}


def _extract_deadlines(text: str) -> tuple[str, str | None]:
    bs_match = BS_DATE_RE.search(text or "")
    bs_str = (
        f"{bs_match.group(1)}-{int(bs_match.group(2)):02d}-{int(bs_match.group(3)):02d}"
        if bs_match
        else None
    )
    ad_match = AD_DATE_RE.search(text or "")
    if ad_match:
        ad_str = f"{ad_match.group(1)}-{int(ad_match.group(2)):02d}-{int(ad_match.group(3)):02d}"
        return ad_str, bs_str
    if bs_str:
        converted = bs_to_ad_iso(bs_str)
        if converted:
            return converted, bs_str
    return "", bs_str


def _fetch_html(client: httpx.Client, url: str) -> str | None:
    for attempt in range(2):
        try:
            resp = client.get(url, follow_redirects=True)
            if resp.status_code == 200 and resp.text:
                return resp.text
        except httpx.HTTPError:
            pass
        time.sleep(0.8 * (attempt + 1))
    return None


def _extract_detail_page(client: httpx.Client, url: str, fallback_text: str) -> dict[str, str]:
    """
    Visit an individual job/tender detail page and extract maximum structured factual detail
    from JSON-LD JobPosting + main article/content containers.
    """
    html = _fetch_html(client, url)
    if not html:
        return {"raw_text": fallback_text}

    soup = BeautifulSoup(html, "lxml")
    extracted: dict[str, str] = {}

    # 1. Inspect JSON-LD JobPosting if available
    for script in soup.find_all("script", type="application/ld+json"):
        try:
            data = json.loads(script.string or "{}")
            objs = data if isinstance(data, list) else [data]
            for obj in objs:
                if not isinstance(obj, dict):
                    continue
                if obj.get("@type") == "JobPosting":
                    if isinstance(obj.get("title"), str):
                        extracted["title"] = obj["title"].strip()
                    org = obj.get("hiringOrganization")
                    if isinstance(org, dict) and isinstance(org.get("name"), str):
                        extracted["organization"] = org["name"].strip()
                    loc = obj.get("jobLocation")
                    if isinstance(loc, dict):
                        addr = loc.get("address") or {}
                        if isinstance(addr, dict) and isinstance(addr.get("addressLocality"), str):
                            extracted["location"] = addr["addressLocality"].strip()
                    if isinstance(obj.get("employmentType"), str):
                        extracted["job_type"] = obj["employmentType"].strip()
                    if isinstance(obj.get("validThrough"), str):
                        extracted["deadline_ad"] = obj["validThrough"].strip()[:10]
                    if isinstance(obj.get("description"), str):
                        clean_desc = BeautifulSoup(obj["description"], "lxml").get_text("\n", strip=True)
                        extracted["jsonld_desc"] = clean_desc
        except Exception:
            continue

    # 2. Remove chrome/navigation and harvest full main content text
    for tag in soup(["script", "style", "noscript", "nav", "footer", "header", "aside"]):
        tag.decompose()

    main_node = (
        soup.find("main")
        or soup.find("article")
        or soup.select_one(".job-detail, .job-description, .notice-detail, #content, .content")
        or soup.body
    )
    full_text = main_node.get_text("\n", strip=True) if main_node else fallback_text
    full_text = re.sub(r"\n{3,}", "\n\n", full_text).strip()

    if extracted.get("jsonld_desc"):
        combined = f"{extracted['jsonld_desc']}\n\n{full_text}"
    else:
        combined = full_text or fallback_text

    extracted["raw_text"] = combined[:8000]

    # Extract notice/IFB number & salary hints
    ifb_m = IFB_RE.search(combined)
    if ifb_m:
        extracted["notice_number"] = ifb_m.group(1).strip()[:80]
    sal_m = SALARY_RE.search(combined)
    if sal_m:
        extracted["salary"] = sal_m.group(0).strip()[:80]

    ad_dl, bs_dl = _extract_deadlines(combined)
    if ad_dl and not extracted.get("deadline_ad"):
        extracted["deadline_ad"] = ad_dl
    if bs_dl:
        extracted["deadline_bs"] = bs_dl

    return extracted


def _build_offline_test_fixtures() -> list[ScoutItem]:
    """Rich deterministic fallback items used when live portals are unreachable during --test."""
    today = today_nepal_ad()
    d_job = (today + timedelta(days=18)).isoformat()
    d_tender = (today + timedelta(days=24)).isoformat()
    return [
        ScoutItem(
            type="job",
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
                "Officer roles across Nepal Administration, Foreign Affairs, and Audit services. "
                "Responsibilities include drafting policy memos, managing public service delivery, "
                "supervising staff, and ensuring statutory compliance. Requirements: Bachelor degree "
                "from a recognized university, age 21-35 (40 for women), written exam & IT test. "
                "Apply online via psconline1.psc.gov.np with citizenship and transcripts."
            ),
            about_org_raw=(
                "The Public Service Commission (Lok Sewa Aayog) is Nepal's constitutional body "
                "responsible for conducting fair, merit-based civil service examinations."
            ),
        ),
        ScoutItem(
            type="job",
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
                "using React, TypeScript, Node.js, and PostgreSQL. Lead code reviews, optimize "
                "REST APIs, and mentor junior engineers. Qualifications: Bachelor in CS/IT, 4+ years "
                "production React & Node.js experience, familiarity with Nepal payment gateways "
                "(ConnectIPS, Fonepay). Benefits: SSF, Dashain bonus, medical insurance, hybrid work."
            ),
            about_org_raw=(
                "Himalayan FinTech builds digital banking and merchant settlement platforms for "
                "Nepali BFIs and cooperatives from its engineering hub in Lalitpur."
            ),
        ),
        ScoutItem(
            type="tender",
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
                "delivering, installing, and commissioning LED solar street lighting systems across "
                "Wards 1 to 10 of Pokhara Metropolitan City (Kaski). Eligible Nepali contractors "
                "with valid firm registration, PAN/VAT, latest tax clearance, and 2+ years solar "
                "experience may download documents and submit e-bids on bolpatra.gov.np."
            ),
        ),
    ]


def scout_blog_topics(max_items: int = 2, skip_http: bool = False) -> list[ScoutItem]:
    """
    Crawl Tier-3 blog discovery headings strictly for topic-gap inspiration (never copying articles)
    and combine with evergreen Nepali career seeds.
    """
    cfg = load_sources_config()
    discovered_headings: list[str] = []

    if not skip_http:
        timeout = float(os.getenv("AGENT_HTTP_TIMEOUT_SEC", "10"))
        with httpx.Client(headers=DEFAULT_HEADERS, timeout=timeout) as client:
            for src in cfg.get("blog_discovery_sources", []):
                html = _fetch_html(client, src["url"])
                if not html:
                    continue
                soup = BeautifulSoup(html, "lxml")
                for el in soup.select(src.get("heading_selector", "h2, h3"))[:8]:
                    txt = " ".join(el.get_text(" ", strip=True).split())
                    if 16 <= len(txt) <= 120:
                        discovered_headings.append(txt)

    topics = cfg.get("blog_topics", [])[:max_items]
    trend_note = (
        f"Current Nepal portal trending topics observed (for gap awareness only, DO NOT copy): "
        f"{'; '.join(discovered_headings[:6])}"
        if discovered_headings
        else ""
    )
    items: list[ScoutItem] = []
    for entry in topics:
        items.append(
            ScoutItem(
                type="blog",
                title=entry["topic"],
                organization="JobsGhar Editorial",
                location="Nepal",
                category=entry.get("category", "Career Advice"),
                source_url="https://jobsghar.com/resume-builder",
                source_name="JobsGhar Editorial Scout",
                source_trusted=True,
                raw_text=(
                    f"Write an original, deeply practical Nepal career guide about: {entry['topic']}. "
                    f"{trend_note}"
                ).strip(),
                keywords_hint=entry.get("keywords", []),
            )
        )
    return items


def run_scout(
    max_per_type: int = 3,
    allow_offline_fallback: bool = True,
    offline: bool = False,
) -> list[ScoutItem]:
    """Fetch listings prioritized by Tier 1 official sources first, then Tier 2 Top 10 portals."""
    cfg = load_sources_config()
    sources = sorted(cfg.get("sources", []), key=lambda s: int(s.get("tier", 2)))
    delay = float(os.getenv("AGENT_REQUEST_DELAY_SEC", "1.0"))
    timeout = float(os.getenv("AGENT_HTTP_TIMEOUT_SEC", "12"))

    discovered: dict[str, list[ScoutItem]] = {"job": [], "tender": []}

    if not offline:
        with httpx.Client(headers=DEFAULT_HEADERS, timeout=timeout) as client:
            for src in sources:
                item_type = src.get("type", "job")
                if item_type not in discovered or len(discovered[item_type]) >= max_per_type:
                    continue

                html = _fetch_html(client, src["url"])
                if not html:
                    time.sleep(delay)
                    continue

                soup = BeautifulSoup(html, "lxml")
                selector = src.get("link_selector", "a")
                seen_urls: set[str] = set()

                for anchor in soup.select(selector):
                    if len(discovered[item_type]) >= max_per_type:
                        break
                    title = " ".join(anchor.get_text(" ", strip=True).split())
                    href = (anchor.get("href") or "").strip()
                    if (
                        len(title) < 12
                        or not href
                        or href.startswith("#")
                        or href.startswith("javascript:")
                    ):
                        continue
                    full_url = urljoin(src["url"], href)
                    if full_url in seen_urls:
                        continue
                    seen_urls.add(full_url)

                    parent_text = (
                        " ".join(anchor.parent.get_text(" ", strip=True).split())
                        if anchor.parent
                        else title
                    )

                    # Deep-crawl individual listing detail page for maximum factual detail
                    detail = _extract_detail_page(client, full_url, parent_text)
                    time.sleep(delay * 0.5)

                    discovered[item_type].append(
                        ScoutItem(
                            type=item_type,
                            title=(detail.get("title") or title)[:180],
                            organization=detail.get("organization")
                            or src.get("default_organization", src["name"]),
                            location=detail.get("location")
                            or src.get("default_location", "Kathmandu"),
                            category=src.get("default_category", "Other"),
                            source_url=full_url,
                            source_name=src["name"],
                            source_trusted=bool(src.get("trusted", False)),
                            raw_text=detail.get("raw_text") or parent_text[:4000],
                            job_type=detail.get("job_type", "Full-time"),
                            salary=detail.get("salary", ""),
                            notice_number=detail.get("notice_number", ""),
                            deadline_ad=detail.get("deadline_ad", ""),
                            deadline_bs=detail.get("deadline_bs"),
                        )
                    )

                time.sleep(delay)

    results: list[ScoutItem] = []
    if allow_offline_fallback:
        fallback = _build_offline_test_fixtures()
        for kind in ("job", "tender"):
            if not discovered[kind]:
                discovered[kind] = [f for f in fallback if f.type == kind][:max_per_type]

    results.extend(discovered["job"][:max_per_type])
    results.extend(discovered["tender"][:max_per_type])
    results.extend(scout_blog_topics(max_items=min(max_per_type, 2), skip_http=offline))
    return results

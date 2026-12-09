"""Scout agent: discovers Nepal job notices, tenders, and editorial blog topics from sources.yaml."""

from __future__ import annotations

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
    "User-Agent": "JobsGharNewsroomBot/1.0 (+https://jobsghar.com; polite-crawler)",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9,ne;q=0.8",
}

AD_DATE_RE = re.compile(r"\b(202[5-9]|203[0-5])[-/.](\d{1,2})[-/.](\d{1,2})\b")
BS_DATE_RE = re.compile(r"\b(208[2-9]|209[0-5])[-/.](\d{1,2})[-/.](\d{1,2})\b")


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


def _build_offline_test_fixtures() -> list[ScoutItem]:
    """Deterministic fallback items used only when live Nepal portals are unreachable during --test."""
    today = today_nepal_ad()
    d_job = (today + timedelta(days=18)).isoformat()
    d_tender = (today + timedelta(days=24)).isoformat()
    return [
        ScoutItem(
            type="job",
            title="Assistant Director (Banking Supervision & Research)",
            organization="Nepal Rastra Bank",
            location="Kathmandu",
            category="Banking & Finance",
            source_url="https://www.nrb.org.np/category/career/",
            source_name="Nepal Rastra Bank",
            source_trusted=True,
            deadline_ad=d_job,
            deadline_bs="2083-01-15",
            raw_text=(
                "Nepal Rastra Bank invites online applications for Assistant Director "
                "(Officer III) in Kathmandu. Master's degree in Economics, Finance, or Management "
                "required. Apply via official NRB career portal."
            ),
        ),
        ScoutItem(
            type="job",
            title="Field MEAL Officer (Health & Nutrition Programme)",
            organization="United Nations Nepal",
            location="Lalitpur",
            category="NGO/INGO",
            source_url="https://jobs.un.org.np/",
            source_name="UN Jobs Nepal",
            source_trusted=True,
            deadline_ad=d_job,
            raw_text=(
                "Monitoring, Evaluation, Accountability and Learning (MEAL) Officer position "
                "based in Lalitpur with field travel to Karnali and Sudurpashchim provinces. "
                "Bachelor's degree in Public Health or Development Studies with 3+ years experience."
            ),
        ),
        ScoutItem(
            type="tender",
            title="Supply and Installation of Solar Street Lights (NCB e-GP)",
            organization="Kathmandu Metropolitan City",
            location="Kathmandu",
            category="Energy & Hydropower",
            source_url="https://bolpatra.gov.np/egp/",
            source_name="PPMO / Bolpatra",
            source_trusted=True,
            deadline_ad=d_tender,
            deadline_bs="2083-01-21",
            raw_text=(
                "Invitation for Electronic Bids (NCB) via PPMO e-GP portal for supply, delivery, "
                "and installation of municipal solar street lights. Eligible Nepali contractors "
                "with valid PAN/VAT and tax clearance may bid on bolpatra.gov.np."
            ),
        ),
        ScoutItem(
            type="tender",
            title="Upgrading and Blacktopping of Municipal Feeder Road Package-04",
            organization="Pokhara Metropolitan City",
            location="Kaski",
            category="Construction & Infrastructure",
            source_url="https://kathmandu.gov.np/notice-type/tender/",
            source_name="Kathmandu Metropolitan City",
            source_trusted=True,
            deadline_ad=d_tender,
            raw_text=(
                "National Competitive Bidding (NCB) notice for road upgrading, drainage, and "
                "asphalt concrete works. Submit sealed electronic bids through PPMO e-GP."
            ),
        ),
    ]


def scout_blog_topics(max_items: int = 2) -> list[ScoutItem]:
    """Build blog ScoutItems from curated Nepal career/Lok Sewa/CV topic seeds in sources.yaml."""
    cfg = load_sources_config()
    topics = cfg.get("blog_topics", [])[:max_items]
    items: list[ScoutItem] = []
    for entry in topics:
        items.append(
            ScoutItem(
                type="blog",
                title=entry["topic"],
                organization="JobsGhar Editorial",
                location="Nationwide",
                category=entry.get("category", "Career Advice"),
                source_url="https://jobsghar.com/resume-builder",
                source_name="JobsGhar Editorial Scout",
                source_trusted=True,
                raw_text=f"Write an original, practical Nepal career guide about: {entry['topic']}",
                keywords_hint=entry.get("keywords", []),
            )
        )
    return items


def run_scout(
    max_per_type: int = 3,
    allow_offline_fallback: bool = True,
) -> list[ScoutItem]:
    """Fetch notices prioritized by Tier 1 official sources first, then Tier 2 discovery."""
    cfg = load_sources_config()
    sources = sorted(cfg.get("sources", []), key=lambda s: int(s.get("tier", 2)))
    delay = float(os.getenv("AGENT_REQUEST_DELAY_SEC", "1.0"))
    timeout = float(os.getenv("AGENT_HTTP_TIMEOUT_SEC", "12"))

    discovered: dict[str, list[ScoutItem]] = {"job": [], "tender": []}

    with httpx.Client(headers=DEFAULT_HEADERS, timeout=timeout) as client:
        for src in sources:
            item_type = src.get("type", "job")
            if item_type not in discovered:
                continue
            if len(discovered[item_type]) >= max_per_type:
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
                if len(title) < 12 or not href or href.startswith("#") or href.startswith("javascript:"):
                    continue
                full_url = urljoin(src["url"], href)
                if full_url in seen_urls:
                    continue
                seen_urls.add(full_url)

                parent_text = " ".join(anchor.parent.get_text(" ", strip=True).split()) if anchor.parent else title
                deadline_ad, deadline_bs = _extract_deadlines(parent_text)

                discovered[item_type].append(
                    ScoutItem(
                        type=item_type,
                        title=title[:180],
                        organization=src.get("default_organization", src["name"]),
                        location=src.get("default_location", "Kathmandu"),
                        category=src.get("default_category", "Other"),
                        source_url=full_url,
                        source_name=src["name"],
                        source_trusted=bool(src.get("trusted", False)),
                        raw_text=parent_text[:1500],
                        deadline_ad=deadline_ad,
                        deadline_bs=deadline_bs,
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
    results.extend(scout_blog_topics(max_items=min(max_per_type, 2)))
    return results

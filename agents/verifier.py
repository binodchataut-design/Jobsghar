"""Deterministic pre-AI verifier: URL health, future deadline, scam filter, and dedupe hash."""

from __future__ import annotations

import os
import re
from datetime import date, timedelta
from urllib.parse import urlparse

import httpx
from pydantic import BaseModel, Field

from config import (
    ScoutItem,
    bs_to_ad_iso,
    compute_dedupe_hash,
    get_firestore_client,
    today_nepal_ad,
)

SCAM_PATTERNS = [
    re.compile(r"\bregistration\s+fee\b", re.I),
    re.compile(r"\bdeposit\s+money\b", re.I),
    re.compile(r"\bpay\s+to\s+apply\b", re.I),
    re.compile(r"\badvance\s+fee\b", re.I),
    re.compile(r"\bprocessing\s+charge\b", re.I),
    re.compile(r"\bsecurity\s+deposit\b.*?\bjob\b", re.I),
    re.compile(r"\bguaranteed\s+visa\b", re.I),
    re.compile(r"दर्ता\s*शुल्क\s*पठाउनु", re.I),
]


class VerificationResult(BaseModel):
    accepted: bool
    reason: str = ""
    dedupe_hash: str
    resolved_deadline_ad: str = ""
    confidence_score: str = "yellow"  # green | yellow | red
    confidence_notes: list[str] = Field(default_factory=list)


def check_url_live(url: str, skip_http: bool = False) -> tuple[bool, int]:
    if skip_http:
        return True, 200
    timeout = float(os.getenv("AGENT_HTTP_TIMEOUT_SEC", "10"))
    headers = {"User-Agent": "JobsGharNewsroomBot/1.0 (+https://jobsghar.com)"}
    try:
        with httpx.Client(headers=headers, timeout=timeout, follow_redirects=True) as client:
            resp = client.head(url)
            if resp.status_code == 405 or resp.status_code == 403:
                resp = client.get(url)
            return 200 <= resp.status_code < 400, resp.status_code
    except httpx.HTTPError:
        return False, 0


def load_existing_dedupe_hashes(dry_run: bool = False) -> tuple[set[str], dict[str, int]]:
    """Load existing dedupe_hashes from drafts + live collections and rejection counts per domain."""
    if dry_run:
        return set(), {}

    db = get_firestore_client()
    hashes: set[str] = set()
    rejected_domains: dict[str, int] = {}

    for doc in db.collection("drafts").stream():
        data = doc.to_dict() or {}
        h = data.get("dedupe_hash")
        if isinstance(h, str) and h:
            hashes.add(h)

    for doc in db.collection("jobs").stream():
        data = doc.to_dict() or {}
        hashes.add(
            compute_dedupe_hash(
                str(data.get("title", "")),
                str(data.get("company", "")),
                str(data.get("deadline", "")),
            )
        )

    for doc in db.collection("tenders").stream():
        data = doc.to_dict() or {}
        hashes.add(
            compute_dedupe_hash(
                str(data.get("title", "")),
                str(data.get("organization", "")),
                str(data.get("closingDate", "")),
            )
        )

    for doc in db.collection("posts").stream():
        data = doc.to_dict() or {}
        hashes.add(compute_dedupe_hash(str(data.get("title", "")), "JobsGhar Editorial", ""))

    for doc in db.collection("source_quality_log").stream():
        data = doc.to_dict() or {}
        dom = str(data.get("domain", "")).lower().strip()
        if dom:
            rejected_domains[dom] = rejected_domains.get(dom, 0) + 1

    return hashes, rejected_domains


def verify_item(
    item: ScoutItem,
    existing_hashes: set[str],
    rejected_domains: dict[str, int],
    skip_http_check: bool = False,
) -> VerificationResult:
    """Run deterministic verification before calling Gemini."""
    notes: list[str] = []
    today = today_nepal_ad()

    # 1. Resolve deadline (BS -> AD conversion if needed)
    deadline_ad = (item.deadline_ad or "").strip()
    if not deadline_ad and item.deadline_bs:
        converted = bs_to_ad_iso(item.deadline_bs)
        if converted:
            deadline_ad = converted
            notes.append(f"Deadline parsed from Nepali BS date ({item.deadline_bs})")

    if item.type in ("job", "tender"):
        if deadline_ad:
            try:
                dl_date = date.fromisoformat(deadline_ad)
                if dl_date < today:
                    return VerificationResult(
                        accepted=False,
                        reason=f"Expired deadline ({deadline_ad})",
                        dedupe_hash="",
                    )
            except ValueError:
                deadline_ad = ""
                notes.append("Could not parse deadline format; defaulted to 14 days for review")
        if not deadline_ad:
            deadline_ad = (today + timedelta(days=14)).isoformat()
            notes.append("No explicit deadline found on source page; set +14d placeholder to verify")

    # 2. Compute SHA-256 dedupe hash
    dedupe_hash = compute_dedupe_hash(item.title, item.organization, deadline_ad)
    if dedupe_hash in existing_hashes:
        return VerificationResult(
            accepted=False,
            reason="Duplicate item (matching dedupe_hash in Firestore)",
            dedupe_hash=dedupe_hash,
        )

    # 3. Deterministic scam pattern check
    combined_text = f"{item.title}\n{item.raw_text}"
    for pattern in SCAM_PATTERNS:
        if pattern.search(combined_text):
            return VerificationResult(
                accepted=False,
                reason=f"Rejected by scam filter ({pattern.pattern})",
                dedupe_hash=dedupe_hash,
            )

    # 4. Verify live HTTP 200 URL (skip for internal editorial blog topics)
    url_ok = True
    if item.type != "blog":
        url_ok, status_code = check_url_live(item.source_url, skip_http=skip_http_check)
        if not url_ok:
            if skip_http_check:
                notes.append("Live URL check skipped in offline test mode")
            else:
                notes.append(f"Source URL returned HTTP {status_code}; verify link manually")

    # 5. Source quality & confidence scoring
    domain = urlparse(item.source_url).netloc.lower().replace("www.", "")
    prior_rejections = rejected_domains.get(domain, 0)
    if prior_rejections >= 3:
        notes.append(f"Domain {domain} has {prior_rejections} prior rejections in source_quality_log")

    if not url_ok or prior_rejections >= 3:
        confidence = "red"
    elif item.source_trusted and len(notes) == 0:
        confidence = "green"
    elif item.source_trusted:
        confidence = "yellow"
    else:
        notes.append("Discovery portal source — verify original employer notice before publishing")
        confidence = "yellow"

    return VerificationResult(
        accepted=True,
        dedupe_hash=dedupe_hash,
        resolved_deadline_ad=deadline_ad,
        confidence_score=confidence,
        confidence_notes=notes,
    )

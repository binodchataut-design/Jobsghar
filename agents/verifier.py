"""Deterministic pre-AI verifier: URL health, smart relative/BS deadline parser, scam filter, and dedupe."""

from __future__ import annotations

import os
import re
from datetime import date, timedelta
from typing import Optional
from urllib.parse import urlparse

import httpx
from pydantic import BaseModel, Field

from config import (
    ScoutItem,
    bs_to_ad_iso,
    compute_canonical_doc_id,
    compute_dedupe_hash,
    compute_loose_hash,
    get_firestore_client,
    normalize_blog_category,
    normalize_url,
    today_nepal_ad,
)
from dateparse import normalize_ad_or_bs_date

SCAM_PATTERNS = [
    re.compile(r"\bregistration\s+fee\b", re.I),
    re.compile(r"\bjoining\s+fee\b", re.I),
    re.compile(r"\bmembership\s+fee\b", re.I),
    re.compile(r"\bannual\s+(?:membership\s+)?fee\b", re.I),
    re.compile(r"\bmembership\b[^\n]{0,40}\b(?:fee|rs\.?|npr|nrs\.?|charge|cost|pay|discount)\b", re.I),
    re.compile(r"\b(?:rs\.?|npr|nrs\.?)\s*[\d,]+\s*(?:for\s+)?(?:annual\s+)?membership\b", re.I),
    re.compile(r"\bentry\s+fee\b", re.I),
    re.compile(r"\btraining\s+fee\b", re.I),
    re.compile(r"\bdeposit\s+money\b", re.I),
    re.compile(r"\bpay\s+to\s+apply\b", re.I),
    re.compile(r"\badvance\s+fee\b", re.I),
    re.compile(r"\bprocessing\s+charge\b", re.I),
    re.compile(r"\bsecurity\s+deposit\b.*?\bjob\b", re.I),
    re.compile(r"\bguaranteed\s+visa\b", re.I),
    re.compile(r"\bcommission[\s-]+only\b", re.I),
    re.compile(r"\b100%\s+commission\b", re.I),
    re.compile(r"\bpurely\s+(?:on\s+)?commission\b", re.I),
    re.compile(r"\bcommission\s+(?:income|basis|based|structure|earning|earnings)\b", re.I),
    re.compile(r"\b(?:earn|earning|income)\s+(?:via|through|on)\s+commission\b", re.I),
    re.compile(r"\bno\s+(?:fixed|basic|base)\s+salary\b", re.I),
    re.compile(r"दर्ता\s*शुल्क\s*पठाउनु", re.I),
    re.compile(r"सदस्यता\s*शुल्क", re.I),
    re.compile(r"वार्षिक\s*शुल्क", re.I),
]

REL_TODAY_RE = re.compile(r"\b(?:expires?|ends?|closing|closes?)\s+today\b|\blast\s+day\b", re.I)
REL_TOMORROW_RE = re.compile(r"\b(?:expires?|ends?|closing)\s+tomorrow\b|\b1\s+day\s+(?:left|remaining)\b", re.I)
REL_DAYS_RE = re.compile(r"\b(\d{1,3})\s+days?\s+(?:left|remaining|from\s+now|to\s+go)\b", re.I)
REL_WEEKS_RE = re.compile(r"\b(\d{1,2})\s+weeks?\s+(?:left|remaining|from\s+now)\b", re.I)
REL_MONTHS_RE = re.compile(r"\b(\d{1,2})\s+months?\s+(?:left|remaining|from\s+now)\b", re.I)
BS_DATE_INLINE_RE = re.compile(r"\b(208[2-9]|209[0-5])[-/.](\d{1,2})[-/.](\d{1,2})\b")


def parse_relative_or_bs_deadline(text: str, today: Optional[date] = None) -> tuple[Optional[str], Optional[str]]:
    """
    Convert relative deadlines ('14 days left', '3 days remaining', 'Expires today', '2 weeks left')
    or Nepali BS dates ('2083-01-15') into an exact YYYY-MM-DD AD date string.
    Returns (iso_ad_date, human_note).
    """
    ref = today or today_nepal_ad()
    src = text or ""

    if REL_TODAY_RE.search(src):
        return ref.isoformat(), f"Deadline parsed from relative text ('Expires today' -> {ref.isoformat()})"

    if REL_TOMORROW_RE.search(src):
        target = (ref + timedelta(days=1)).isoformat()
        return target, f"Deadline parsed from relative text ('1 day left' -> {target})"

    m_days = REL_DAYS_RE.search(src)
    if m_days:
        n = min(120, max(0, int(m_days.group(1))))
        target = (ref + timedelta(days=n)).isoformat()
        return target, f"Deadline parsed from relative text ('{m_days.group(0)}' -> {target})"

    m_weeks = REL_WEEKS_RE.search(src)
    if m_weeks:
        n = min(16, max(1, int(m_weeks.group(1))))
        target = (ref + timedelta(days=n * 7)).isoformat()
        return target, f"Deadline parsed from relative text ('{m_weeks.group(0)}' -> {target})"

    m_months = REL_MONTHS_RE.search(src)
    if m_months:
        n = min(4, max(1, int(m_months.group(1))))
        target = (ref + timedelta(days=n * 30)).isoformat()
        return target, f"Deadline parsed from relative text ('{m_months.group(0)}' -> {target})"

    m_bs = BS_DATE_INLINE_RE.search(src)
    if m_bs:
        bs_str = f"{m_bs.group(1)}-{int(m_bs.group(2)):02d}-{int(m_bs.group(3)):02d}"
        converted = bs_to_ad_iso(bs_str)
        if converted:
            return converted, f"Deadline parsed from Nepali BS date ({bs_str} -> {converted})"

    return None, None


class VerificationResult(BaseModel):
    accepted: bool
    reason: str = ""
    dedupe_hash: str
    resolved_deadline_ad: str = ""
    has_explicit_deadline: bool = True
    confidence_score: str = "yellow"  # green | yellow | red
    confidence_notes: list[str] = Field(default_factory=list)


def check_url_live(url: str, skip_http: bool = False) -> tuple[bool, int]:
    if skip_http:
        return True, 200
    timeout = float(os.getenv("AGENT_HTTP_TIMEOUT_SEC", "10"))
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36"
    }
    try:
        try:
            from curl_cffi import requests as cffi_requests  # type: ignore

            resp = cffi_requests.get(url, impersonate="chrome", timeout=timeout, allow_redirects=True)
            return 200 <= resp.status_code < 400, int(resp.status_code)
        except ImportError:
            with httpx.Client(headers=headers, timeout=timeout, follow_redirects=True) as client:
                resp = client.head(url)
                if resp.status_code in (403, 405):
                    resp = client.get(url)
                return 200 <= resp.status_code < 400, resp.status_code
    except Exception:
        return False, 0


class ExistingState(BaseModel):
    """Everything already in Firestore that the agents must not duplicate."""

    hashes: set[str] = Field(default_factory=set)
    rejected_domains: dict[str, int] = Field(default_factory=dict)
    source_urls: set[str] = Field(default_factory=set)
    blog_category_counts: dict[str, int] = Field(default_factory=dict)
    blogs_created_today: int = 0
    todays_blog_drafts: list[str] = Field(default_factory=list)


def _is_created_today_nepal(data: dict, today_iso: str) -> bool:
    """Return True if a Firestore draft doc was created today in Nepal time (UTC+05:45)."""
    created_at = str(data.get("created_at") or "").strip()
    if created_at:
        try:
            from datetime import datetime, timezone

            dt = datetime.fromisoformat(created_at.replace("Z", "+00:00"))
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            nepal_dt = dt + timedelta(hours=5, minutes=45)
            return nepal_dt.date().isoformat() == today_iso
        except ValueError:
            return created_at[:10] == today_iso

    posted_at = str(data.get("posted_at") or "").strip()[:10]
    return posted_at == today_iso


def load_existing_state(dry_run: bool = False) -> ExistingState:
    """One pass over drafts / jobs / tenders / posts via Firestore REST: dedupe hashes, URLs, rejections, blog counts."""
    state = ExistingState()
    if dry_run:
        return state

    db = get_firestore_client()
    today_iso = today_nepal_ad().isoformat()

    def add(title: str, org: str, deadline: str, url: str = "") -> None:
        state.hashes.add(compute_dedupe_hash(title, org, deadline))
        norm = normalize_url(url)
        if norm:
            state.source_urls.add(norm)
            state.hashes.add(compute_canonical_doc_id(norm, title, org, deadline))
        loose = compute_loose_hash(title, org)
        if loose:
            state.hashes.add(loose)

    for doc_id, data in db.list_documents("drafts"):
        h = data.get("dedupe_hash") or doc_id
        if isinstance(h, str) and h:
            state.hashes.add(h)
        add(
            str(data.get("title", "")),
            str(data.get("organization", "")),
            str(data.get("deadline_ad", "")),
            str(data.get("source_url", "")),
        )
        if data.get("type") == "blog" and data.get("status") != "rejected":
            bcat = normalize_blog_category(str(data.get("category", "")))
            state.blog_category_counts[bcat] = state.blog_category_counts.get(bcat, 0) + 1
            if _is_created_today_nepal(data, today_iso):
                state.blogs_created_today += 1
                b_title = str(data.get("title") or doc_id).strip()
                b_status = str(data.get("status") or "draft").strip()
                state.todays_blog_drafts.append(f"{b_title} [{b_status}]")

    for _, data in db.list_documents("jobs"):
        if data.get("status") == "expired":
            continue  # an old, expired posting must not block a genuine re-post
        add(
            str(data.get("title", "")),
            str(data.get("company", "")),
            str(data.get("deadline", "")),
            str(data.get("sourceUrl") or data.get("applyUrl") or ""),
        )

    for _, data in db.list_documents("tenders"):
        if data.get("status") == "expired":
            continue
        add(
            str(data.get("title", "")),
            str(data.get("organization", "")),
            str(data.get("closingDate", "")),
            str(data.get("sourceUrl") or ""),
        )

    for _, data in db.list_documents("posts"):
        state.hashes.add(compute_dedupe_hash(str(data.get("title", "")), "JobsGhar Editorial", ""))
        bcat = normalize_blog_category(str(data.get("category", "")))
        state.blog_category_counts[bcat] = state.blog_category_counts.get(bcat, 0) + 1

    for _, data in db.list_documents("source_quality_log"):
        reason = str(data.get("reason", "")).strip()
        if reason.lower() != "scam / unverified":
            continue
        dom = str(data.get("domain", "")).lower().strip()
        if dom:
            state.rejected_domains[dom] = state.rejected_domains.get(dom, 0) + 1

    return state


def load_existing_dedupe_hashes(dry_run: bool = False) -> tuple[set[str], dict[str, int]]:
    """Backward-compatible wrapper around :func:`load_existing_state`."""
    st = load_existing_state(dry_run=dry_run)
    return st.hashes, st.rejected_domains


def _verify_blog_item(
    item: ScoutItem,
    existing_hashes: set[str],
) -> VerificationResult:
    """
    Dedicated validation schema for blog/career/Lok Sewa drafts.
    Never rejects blogs for missing job-only fields, and NEVER marks an AI blog draft green.
    """
    title = (item.title or "").strip()
    if len(title) < 3:
        return VerificationResult(accepted=False, reason="Blog title too short", dedupe_hash="")

    org = (item.organization or "JobsGhar Editorial").strip() or "JobsGhar Editorial"
    dedupe_hash = compute_dedupe_hash(title, org, "")
    canonical_hash = compute_canonical_doc_id(item.source_url, title, org, "")
    if dedupe_hash in existing_hashes or canonical_hash in existing_hashes:
        return VerificationResult(
            accepted=False,
            reason="Duplicate blog topic (already drafted or published)",
            dedupe_hash=dedupe_hash,
        )

    combined_text = f"{title}\n{item.raw_text}"
    for pattern in SCAM_PATTERNS:
        if pattern.search(combined_text):
            return VerificationResult(
                accepted=False,
                reason=f"Rejected by scam filter ({pattern.pattern})",
                dedupe_hash=dedupe_hash,
            )

    if not item.fetched_sources:
        return VerificationResult(
            accepted=False,
            reason="Needs source material",
            dedupe_hash=dedupe_hash,
        )

    return VerificationResult(
        accepted=True,
        dedupe_hash=dedupe_hash,
        resolved_deadline_ad="",
        confidence_score="yellow",
        confidence_notes=[],
    )


def verify_item(
    item: ScoutItem,
    existing_hashes: set[str],
    rejected_domains: dict[str, int],
    skip_http_check: bool = False,
) -> VerificationResult:
    """Run deterministic verification before calling Gemini."""
    # Dedicated blog validation branch: never drops blogs for missing job-only fields
    if item.type == "blog":
        return _verify_blog_item(item, existing_hashes)

    notes: list[str] = []
    today = today_nepal_ad()
    norm_url = normalize_url(item.source_url)

    # 0. Issuer check for tenders/notices (government issuers are skipped in run_pipeline)
    if item.type == "tender":
        from config import classify_issuer

        issuer = classify_issuer(item.organization, item.source_url, item.raw_text)
        item.issuer_type = issuer
        if issuer == "unknown":
            notes.append("issuer type unclear")

    # 1. Freshness filter: jobs keep 1-day rule; notices keep future deadline or first-seen no-deadline
    max_age_env = os.getenv("MAX_POSTING_AGE_DAYS", "1").strip()
    try:
        max_age_days = int(max_age_env)
    except ValueError:
        max_age_days = 1

    posted_at_str = (item.posted_at or "").strip()
    if posted_at_str:
        posted_ad, _ = normalize_ad_or_bs_date(posted_at_str)
        posted_at_str = posted_ad
        if posted_at_str:
            try:
                posted_date = date.fromisoformat(posted_at_str)
                age_days = (today - posted_date).days
                if item.type == "job" and max_age_days >= 0 and age_days > max_age_days:
                    return VerificationResult(
                        accepted=False,
                        reason=f"Skipped: older than {max_age_days} day(s) (posted {posted_at_str})",
                        dedupe_hash="",
                    )
                item.posted_at = posted_at_str
                notes.append(f"Posted on {posted_at_str}")
            except ValueError:
                posted_at_str = ""

    if not posted_at_str:
        notes.append("Posting date not shown, check the source")

    # 1. Resolve deadline: AD ISO (converting BS >= 2070) -> explicit BS -> relative text
    deadline_ad = (item.deadline_ad or "").strip()
    if deadline_ad:
        norm_ad, norm_bs = normalize_ad_or_bs_date(deadline_ad)
        if norm_bs:
            item.deadline_bs = item.deadline_bs or norm_bs
            if norm_ad:
                notes.append(f"Deadline converted from Nepali BS date ({norm_bs} -> {norm_ad})")
        deadline_ad = norm_ad

    if not deadline_ad and item.deadline_bs:
        converted = bs_to_ad_iso(item.deadline_bs)
        if converted:
            deadline_ad = converted
            notes.append(f"Deadline parsed from Nepali BS date ({item.deadline_bs} -> {converted})")

    if not deadline_ad and item.type in ("job", "tender"):
        rel_ad, rel_note = parse_relative_or_bs_deadline(f"{item.title}\n{item.raw_text}", today=today)
        if rel_ad:
            deadline_ad = rel_ad
            if rel_note:
                notes.append(rel_note)

    has_explicit_deadline = False
    if item.type in ("job", "tender"):
        if deadline_ad:
            try:
                dl_date = date.fromisoformat(deadline_ad)
                if dl_date.year >= 2070:
                    deadline_ad = ""
                elif dl_date < today:
                    return VerificationResult(
                        accepted=False,
                        reason=f"Expired deadline ({deadline_ad})",
                        dedupe_hash="",
                    )
                else:
                    has_explicit_deadline = True
            except ValueError:
                deadline_ad = ""
                notes.append("Could not parse deadline format; verify deadline manually")
        if not deadline_ad:
            notes.append("No deadline stated on source page — verify before publishing")

    # 2. Compute deterministic SHA-256 dedupe hashes (URL-canonical + title/org/deadline + loose)
    title_org_hash = compute_dedupe_hash(item.title, item.organization, deadline_ad)
    canonical_doc_id = compute_canonical_doc_id(norm_url, item.title, item.organization, deadline_ad)
    if title_org_hash in existing_hashes or canonical_doc_id in existing_hashes:
        return VerificationResult(
            accepted=False,
            reason="Duplicate item (already staged earlier in this run or in Firestore)",
            dedupe_hash=canonical_doc_id,
        )
    loose_hash = compute_loose_hash(item.title, item.organization)
    if loose_hash and loose_hash in existing_hashes:
        return VerificationResult(
            accepted=False,
            reason="Duplicate vacancy already staged/live from another source (same title + employer)",
            dedupe_hash=canonical_doc_id,
        )

    # 3. Deterministic scam pattern check
    combined_text = f"{item.title}\n{item.raw_text}"
    for pattern in SCAM_PATTERNS:
        if pattern.search(combined_text):
            return VerificationResult(
                accepted=False,
                reason=f"Rejected by scam filter ({pattern.pattern})",
                dedupe_hash=canonical_doc_id,
            )

    # 3b. Job quality gate: reject stub job detail pages that lack real body text
    if item.type == "job" and item.detail_fetched and len((item.raw_text or "").strip()) < 90:
        return VerificationResult(
            accepted=False,
            reason="Stub job page (insufficient body detail extracted from source page)",
            dedupe_hash=canonical_doc_id,
        )

    # 4. Verify live HTTP 200 URL (skip if scout already fetched detail page)
    url_ok = True
    if not item.detail_fetched:
        url_ok, status_code = check_url_live(norm_url or item.source_url, skip_http=skip_http_check)
        if not url_ok:
            if skip_http_check:
                notes.append("Live URL check skipped in offline test mode")
            else:
                notes.append(f"Source URL returned HTTP {status_code}; verify link manually")

    # 5. Source quality & confidence scoring
    domain = urlparse(norm_url or item.source_url).netloc.lower().replace("www.", "")
    prior_rejections = rejected_domains.get(domain, 0)
    if prior_rejections >= 3:
        notes.append(f"Domain {domain} has {prior_rejections} prior 'Scam / Unverified' rejections")

    if (item.organization or "").strip().lower() in ("nepal employer", ""):
        notes.append("Employer name not found on source page - set the company name before publishing")

    warning_notes = [n for n in notes if not n.startswith("Posted on ")]
    if not url_ok or prior_rejections >= 3 or (item.type in ("job", "tender") and not has_explicit_deadline):
        confidence = "red"
    elif item.source_trusted and len(warning_notes) == 0:
        confidence = "green"
    elif item.source_trusted:
        confidence = "yellow"
    else:
        notes.append("Discovery portal source — verify original employer notice before publishing")
        confidence = "yellow"

    return VerificationResult(
        accepted=True,
        dedupe_hash=canonical_doc_id,
        resolved_deadline_ad=deadline_ad,
        has_explicit_deadline=has_explicit_deadline,
        confidence_score=confidence,
        confidence_notes=notes,
    )


_FORBIDDEN_NOISE_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("###", re.compile(r"###")),
    ("Related Jobs", re.compile(r"\brelated\s+jobs\b", re.I)),
    ("Cookie", re.compile(r"\bcookie\b", re.I)),
]


_BLOG_MIN_WORDS = 1200
_BLOG_TABLE_RE = re.compile(r"^\s*\|.*\|\s*$\n^\s*\|[\s|:-]+\|\s*$", re.M)
_BLOG_JOBSGHA_LINK_RE = re.compile(r"\]\((?:https?://(?:www\.)?jobsghar\.com)?/(?:jobs|tenders|resume-builder)\b", re.I)


def verify_blog_draft_quality(body: str, topic: str = "") -> tuple[bool, str]:
    """
    Quality gate for AI-generated blog drafts:
    - Minimum 1,200 words.
    - No markdown tables.
    - Must include: Key Points, Example, Common Mistakes, Checklist, FAQ, JobsGhar link,
      Sources section with at least one cited source, and 'Information checked on <date>'.
    - For study-plan topics: must include a week-by-week plan broken down by paper/subject.
    """
    text = (body or "").strip()
    words = len(re.findall(r"\S+", text))
    if words < _BLOG_MIN_WORDS:
        return False, f"Blog draft under {_BLOG_MIN_WORDS} words (got {words})"

    if _BLOG_TABLE_RE.search(text):
        return False, "Blog draft contains a markdown table (not supported by blog renderer)"

    low = text.lower()
    missing: list[str] = []
    if not re.search(r"(?m)^##\s+.*key\s+points", low):
        missing.append("Key Points section")
    if not re.search(r"(?m)^##+\s+.*example", low):
        missing.append("Example section")
    if not re.search(r"(?m)^##+\s+.*mistake", low):
        missing.append("Common Mistakes section")
    if not re.search(r"(?m)^##+\s+.*checklist", low):
        missing.append("Checklist section")
    if not re.search(r"(?m)^##+\s+.*(?:frequently\s+asked|faq)", low):
        missing.append("Frequently Asked Questions section")
    if not re.search(r"(?m)^##\s+.*sources?", low):
        missing.append("Sources section")
    if "information checked on" not in low:
        missing.append("'Information checked on <date>' line")
    if not _BLOG_JOBSGHA_LINK_RE.search(text):
        missing.append("JobsGhar internal link (/jobs, /tenders, or /resume-builder)")
    if "study plan" in (topic or "").lower():
        if not (re.search(r"\bweek\s+1\b", low) and re.search(r"\bweek\s+2\b", low)):
            missing.append("week-by-week breakdown (Week 1, Week 2, ...)")
        if not re.search(r"\b(?:paper|subject)\b", low):
            missing.append("paper/subject breakdown")

    if missing:
        return False, "Blog draft missing required elements: " + ", ".join(missing)

    return True, ""


def verify_draft_quality(item: ScoutItem, written: object) -> tuple[bool, str]:
    """
    Post-extraction quality gate applied after writer_seo formatting:
    - Jobs: must have valid distinct title & company, summary_en >= 200 chars and >= 3 non-empty lines,
      must NOT contain '###', 'Related Jobs', or 'Cookie', and must pass fee/commission scam checks.
    - Tenders: must have valid title & procuring entity, >= 40 chars, and pass noise & scam checks.
    - Blogs: >= 1,200 words, required sections, JobsGhar link, Sources + checked date, no tables.
    """
    summary_en = str(getattr(written, "summary_en", "") or "").strip()
    requirements_text = str(getattr(written, "requirements_text", "") or "").strip()
    about_company = str(getattr(written, "about_company", "") or "").strip()
    how_to_apply = str(getattr(written, "how_to_apply", "") or "").strip()

    if item.type == "blog":
        return verify_blog_draft_quality(summary_en, topic=item.title)

    # Check forbidden headings / portal UI chrome in job & tender text
    combined = "\n".join([summary_en, requirements_text, about_company, how_to_apply])
    for label, pattern in _FORBIDDEN_NOISE_PATTERNS:
        if pattern.search(combined):
            return False, f"Rejected: {item.type} text contains forbidden token '{label}'"

    # Also run fee / membership / commission scam filter on the AI-generated output
    for pattern in SCAM_PATTERNS:
        if pattern.search(combined):
            return False, f"Rejected by fee/commission filter on AI output ({pattern.pattern})"

    from scout import _is_generic_title, _looks_like_company_name, _norm_cmp, _usable_org

    eff_title = str(getattr(written, "extracted_title", "") or "").strip() or (item.title or "").strip()
    eff_company = str(getattr(written, "extracted_company", "") or "").strip() or (item.organization or "").strip()

    if item.type == "tender":
        if not eff_title or _is_generic_title(eff_title):
            return False, f"Rejected: unclear or missing tender title ('{eff_title}')"
        if not eff_company or not _usable_org(eff_company, page_url=item.source_url):
            return False, f"Rejected: missing procuring entity ('{eff_company}')"
        if len(summary_en) < 40:
            return False, "Tender notice summary too short"
        return True, ""

    # Validate resolved title & company for jobs
    if not eff_title or _is_generic_title(eff_title) or _looks_like_company_name(eff_title):
        return False, f"Rejected: unclear or invalid job title ('{eff_title}')"
    if not eff_company or not _usable_org(eff_company, page_url=item.source_url):
        return False, f"Rejected: unclear or invalid company name ('{eff_company}')"
    if _norm_cmp(eff_title) == _norm_cmp(eff_company):
        return False, f"Rejected: job title equals company name ('{eff_title}')"

    # Job full_details quality gate: >= 200 characters and >= 3 non-empty lines
    non_empty_lines = [ln for ln in summary_en.splitlines() if ln.strip()]
    if len(summary_en) < 200 or len(non_empty_lines) < 3:
        return (
            False,
            f"Rejected: job full details too short "
            f"(got {len(summary_en)} chars, {len(non_empty_lines)} non-empty lines; need >= 200 chars and >= 3 lines)",
        )

    return True, ""




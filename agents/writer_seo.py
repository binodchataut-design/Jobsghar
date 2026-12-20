"""Writer & SEO agent: fixed JobsGhar formatting built in Python from structured Gemini extraction."""

from __future__ import annotations

import os
import random
import re
import time
from typing import Any, Callable, Optional, TypeVar
from pydantic import BaseModel, Field

import config as _cfg
from config import (
    JOB_CATEGORIES,
    ScoutItem,
    extract_dictionary_skills,
    normalize_nepal_location,
    slugify,
)
from dateparse import normalize_ad_or_bs_date

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"

_T = TypeVar("_T")
_LAST_GEMINI_CALL_AT: float = 0.0


def get_configured_fallback_model() -> str:
    """Return fallback Gemini model if configured in config.py or env, else ''."""
    return (
        str(getattr(_cfg, "GEMINI_FALLBACK_MODEL", "") or "").strip()
        or os.getenv("GEMINI_FALLBACK_MODEL", "").strip()
    )


def _is_retryable_gemini_error(exc: Exception) -> bool:
    msg = f"{type(exc).__name__}: {exc}".upper()
    return (
        "429" in msg
        or "503" in msg
        or "RESOURCE_EXHAUSTED" in msg
        or "UNAVAILABLE" in msg
        or "HIGH DEMAND" in msg
        or "RATE LIMIT" in msg
    )


def _parse_retry_delay_seconds(exc: Exception, attempt: int) -> float:
    base = float(os.getenv("GEMINI_RETRY_BASE_SEC", "10.0"))
    if base <= 0:
        return 0.0
    msg = str(exc)
    m = re.search(r"retry\s+in\s+(\d+(?:\.\d+)?)s", msg, re.I) or re.search(
        r"retryDelay['\"]?\s*[:=]\s*['\"]?(\d+(?:\.\d+)?)s", msg, re.I
    )
    if m:
        try:
            jitter = random.uniform(0.0, 2.0)
            return max(5.0, float(m.group(1)) + 1.0 + jitter)
        except ValueError:
            pass
    exp_delay = base * (2 ** attempt)
    jitter = random.uniform(0.0, exp_delay * 0.2)
    return exp_delay + jitter


def call_gemini_with_rate_limit(
    fn: Callable[[], _T],
    *,
    label: str = "gemini",
    api_key: str = "",
    max_retries: int = 5,
    fallback_fn: Optional[Callable[[], _T]] = None,
) -> _T:
    """
    Enforce at least GEMINI_MIN_INTERVAL_SEC (default 5.0s) between Gemini calls,
    retry up to 5 times on HTTP 429 / 503 with exponential backoff + jitter (10s, 20s, 40s...),
    and use `fallback_fn` on the final attempt if provided.
    """
    global _LAST_GEMINI_CALL_AT
    min_interval = float(os.getenv("GEMINI_MIN_INTERVAL_SEC", "5.0"))

    for attempt in range(max_retries + 1):
        if min_interval > 0 and _LAST_GEMINI_CALL_AT > 0:
            elapsed = time.monotonic() - _LAST_GEMINI_CALL_AT
            wait = min_interval - elapsed
            if wait > 0:
                time.sleep(wait)

        _LAST_GEMINI_CALL_AT = time.monotonic()
        use_fallback = attempt == max_retries and fallback_fn is not None
        call_target = fallback_fn if use_fallback else fn
        try:
            return call_target()  # type: ignore[misc]
        except Exception as exc:
            if attempt < max_retries and _is_retryable_gemini_error(exc):
                delay = _parse_retry_delay_seconds(exc, attempt)
                err_short = _sanitize_error(exc, api_key)[:100]
                fb_note = " (next: fallback model)" if (attempt + 1 == max_retries and fallback_fn is not None) else ""
                print(
                    f"[GEMINI RETRY {attempt + 1}/{max_retries}] {label} -> "
                    f"waiting {delay:.1f}s ({err_short}){fb_note}"
                )
                if delay > 0:
                    time.sleep(delay)
                continue
            raise
    raise RuntimeError("Unreachable Gemini retry loop exit")


class JobAiExtraction(BaseModel):
    job_title: str = Field(
        default="",
        description="Exact job title stated on the page (must appear in the page text; never the company name, portal name, or 'Detail').",
    )
    company_name: str = Field(
        default="",
        description="Exact hiring company/organization name stated on the page (must appear in the page text; never the job portal name, LinkedIn, Facebook, or 'Detail').",
    )
    category: str = Field(
        default="Other",
        description=(
            "Choose the single best JobsGhar category from these 11 exact values: "
            + ", ".join(JOB_CATEGORIES)
            + "."
        ),
    )
    full_details: str = Field(
        default="",
        description=(
            "The WHOLE job notice in source order using '##' headings and '- ' bullets: description, "
            "duties, requirements/eligibility, how to apply / notice instructions, about the organization, "
            "and all other facts on the page. Keep Nepali in Nepali and English in English."
        ),
    )
    responsibilities: list[str] = Field(
        default_factory=list,
        description="Optional in-memory list of duties for skill detection.",
    )
    requirements: list[str] = Field(
        default_factory=list,
        description="Optional in-memory list of requirements for skill detection.",
    )
    skills: list[str] = Field(
        default_factory=list,
        description="Explicit technical/domain skill keywords stated on the page.",
    )
    vacancy_count: str = Field(
        default="",
        description="Number of open positions ONLY if explicitly stated on the page (e.g. '1', '3', '15'); empty string if not stated. Never guess.",
    )
    gender: str = Field(
        default="",
        description="Gender preference ONLY if explicitly stated on the notice ('All genders', 'Female only', 'Male only', or 'Female candidates encouraged'). Never infer from job title or pronouns; empty string if not stated.",
    )
    experience_years: str = Field(
        default="",
        description="Required years of experience ONLY if explicitly stated on the notice (e.g. 'No experience needed', '6 months+', '1+ years', '2+ years', '3–5 years'); empty string if not stated. Never guess.",
    )
    contact_phone: str = Field(
        default="",
        description="Employer contact phone number ONLY if explicitly printed in the notice (7-20 chars, digits, spaces, +, - only). Never guess; empty string if not stated.",
    )
    seo_title: str = Field(default="", description="SEO title <= 60 chars ending with '| JobsGhar'.")
    meta_description: str = Field(default="", description="Factual meta description <= 155 chars.")
    slug: str = Field(default="", description="Lowercase slug using a-z, 0-9, and hyphens only.")
    keywords: list[str] = Field(default_factory=list, description="4-8 relevant Nepal job SEO keywords.")


class TenderAiExtraction(BaseModel):
    tender_title: str = Field(
        default="",
        description="Exact project or tender notice title stated on the page (must appear in the page text; never 'Nepal e-GP' or 'Public Procurement').",
    )
    procuring_entity: str = Field(
        default="",
        description="Exact procuring entity / municipality / office / organization inviting bids (must appear in the page text; never default to PPMO unless PPMO itself is the procuring entity).",
    )
    closing_date_ad: str = Field(
        default="",
        description="Bid closing / submission deadline in YYYY-MM-DD (AD) if stated on the page; empty string if not stated. If the notice only gives a Nepali BS date, convert to AD or provide the BS date.",
    )
    project_location: str = Field(
        default="",
        description="District, municipality, or project site location stated in the tender notice (e.g. 'Pokhara', 'Kaski', 'Butwal', 'Morang'); empty string if not stated.",
    )
    notice_number: str = Field(
        default="",
        description="Official IFB / NCB / ICB / Contract / Notice ID if stated on the page; empty string if not stated.",
    )
    full_details: str = Field(
        default="",
        description=(
            "The WHOLE tender notice in source order using '##' headings and '- ' bullets: overview, "
            "scope of work, eligibility/requirements, submission/application instructions, about the "
            "procuring entity, and all other facts, dates, numbers, and conditions on the page. "
            "Keep Nepali in Nepali and English in English."
        ),
    )
    seo_title: str = Field(default="", description="SEO title <= 60 chars ending with '| JobsGhar'.")
    meta_description: str = Field(default="", description="Factual meta description <= 155 chars.")
    slug: str = Field(default="", description="Lowercase slug using a-z, 0-9, and hyphens only.")
    keywords: list[str] = Field(default_factory=list, description="4-8 relevant Nepal tender SEO keywords.")


class BlogAiExtraction(BaseModel):
    body_markdown: str = Field(
        description="Complete original Nepal career/Lok Sewa/e-GP guide in English using ## and ### markdown headings and '- ' bullets."
    )
    summary_np: str = Field(default="", description="Concise 2-sentence Nepali (Devanagari) summary.")
    seo_title: str = Field(default="", description="SEO title <= 60 chars ending with '| JobsGhar'.")
    meta_description: str = Field(default="", description="Helpful meta description <= 155 chars.")
    slug: str = Field(default="", description="Lowercase slug using a-z, 0-9, and hyphens only.")
    keywords: list[str] = Field(default_factory=list, description="4-8 relevant Nepal career SEO keywords.")


class WriterSeoOutput(BaseModel):
    """Final formatted output consumed by run_pipeline.py and verified by verifier.py."""

    summary_en: str
    summary_np: str = ""
    requirements: list[str] = Field(default_factory=list)
    requirements_text: str = ""
    skills: list[str] = Field(default_factory=list)
    about_company: str = ""
    how_to_apply: str = ""
    seo_title: str = ""
    meta_description: str = ""
    slug: str = ""
    keywords: list[str] = Field(default_factory=list)
    social_caption_fb: str = ""
    social_caption_tg: str = ""
    # In-memory structured metadata for quality-gate & pipeline resolution (not written as extra Firestore fields)
    overview: str = ""
    responsibilities: list[str] = Field(default_factory=list)
    extracted_title: str = ""
    extracted_company: str = ""
    extracted_category: str = ""
    extracted_location: str = ""
    extracted_deadline_ad: str = ""
    extracted_deadline_bs: Optional[str] = None
    extracted_notice_number: str = ""
    extracted_vacancy_count: str = ""
    extracted_gender: str = ""
    extracted_experience_years: str = ""
    extracted_contact_phone: str = ""
    text_truncated: bool = False
    # Locked verbatim pass-through fields (never altered by SEO rewriting)
    original_source_url: str = ""
    apply_url: str = ""
    apply_via_portal: bool = False
    document_links: list[dict[str, Any]] = Field(default_factory=list)
    reference_links: list[dict[str, Any]] = Field(default_factory=list)
    reference_number: str = ""
    notice_subtype: str = ""
    application_email: str = ""
    closing_time: str = ""
    issuing_organization: str = ""
    issuer_type: str = "unknown"
    work_type: str = ""
    apply_route: str = "none"
    priority_rank: int = 3
    access_note: str = ""
    missing_apply_url: bool = False
    missing_docs: bool = False
    missing_ref_no: bool = False
    rejected_hallucinated_urls: list[str] = Field(default_factory=list)


_LEADING_HASH_RE = re.compile(r"^\s*#+\s*", re.M)
_LEADING_BULLET_RE = re.compile(r"^\s*(?:[-•*]|\d+[.)])\s+")
_REDUNDANT_ADDITIONAL_RE = re.compile(
    r"^(?:application\s+)?(?:deadline|closing\s+date|apply\s+before|last\s+date|"
    r"job\s+location|work\s+location|location|job\s+type|employment\s+type)\s*[:\-–]",
    re.I,
)


def _strip_hash_headings(text: str) -> str:
    """Remove any '#' markdown headings from AI-returned text (Python adds '## ' section headings itself)."""
    cleaned = _LEADING_HASH_RE.sub("", text or "")
    cleaned = cleaned.replace("###", "").replace("##", "")
    return re.sub(r"\n{3,}", "\n\n", cleaned).strip()


def _clean_items(items: list[str], limit: int = 15) -> list[str]:
    out: list[str] = []
    for raw in items or []:
        s = _LEADING_BULLET_RE.sub("", str(raw or "").strip())
        s = _strip_hash_headings(s)
        s = " ".join(s.split())
        if s:
            out.append(s[:300])
    return list(dict.fromkeys(out))[:limit]


def _norm_text(s: str) -> str:
    return re.sub(r"[^a-z0-9\u0900-\u097f]+", " ", (s or "").lower()).strip()


def appears_in_page_text(value: str, page_text: str) -> bool:
    """Return True only when `value` genuinely appears in the source page text."""
    v = _norm_text(value)
    if len(v) < 3:
        return False
    hay = _norm_text(page_text)
    if not hay:
        return False
    return v in hay


def _resolve_valid_category(raw_cat: str) -> str:
    cleaned = (raw_cat or "").strip().lower()
    for official in JOB_CATEGORIES:
        if official.lower() == cleaned:
            return official
    return ""


def _clean_full_details(text: str) -> str:
    """Normalize line endings, convert ###/#### headings to ##, and collapse excess blank lines."""
    normalized = (text or "").replace("\r\n", "\n").replace("\r", "\n")
    normalized = re.sub(r"^\s*#{3,6}\s+", "## ", normalized, flags=re.M)
    normalized = normalized.replace("###", "")
    return re.sub(r"\n{3,}", "\n\n", normalized).strip()


def _normalize_vacancy_count(raw_val: str) -> str:
    s = " ".join((raw_val or "").split()).strip()
    if not s or s.lower() in ("not specified", "n/a", "none", "unknown", "unspecified", "-"):
        return ""
    m = re.search(r"\b(\d{1,4})\b", s)
    if not m:
        return ""
    n = int(m.group(1))
    if n <= 0 or n > 5000:
        return ""
    return str(n)


_GENDER_EXPLICIT_PAGE_RE = re.compile(
    r"\b(?:female|male|women|woman|men|gender|all\s+genders|both\s+genders|ladies|gentlemen)\b|महिला|पुरुष|लिङ्ग",
    re.I,
)


def _normalize_gender(raw_val: str, page_text: str = "") -> str:
    s = " ".join((raw_val or "").split()).strip()
    if not s:
        return ""
    low = s.lower()
    if low in ("not specified", "n/a", "none", "unknown", "unspecified", "-"):
        return ""
    # Never infer gender when the notice text does not mention gender at all
    if page_text and not _GENDER_EXPLICIT_PAGE_RE.search(page_text):
        return ""
    if "encourage" in low and ("female" in low or "women" in low):
        return "Female candidates encouraged"
    if low in ("female only", "female", "women only", "women") or ("female" in low and "only" in low):
        return "Female only"
    if low in ("male only", "male", "men only", "men") or ("male" in low and "only" in low):
        return "Male only"
    if low in ("all genders", "all", "any", "both", "both genders", "male/female", "male or female", "open to all"):
        return "All genders"
    return ""


_STANDARD_EXP_YEARS = {
    "no experience needed": "No experience needed",
    "no experience": "No experience needed",
    "fresher": "No experience needed",
    "0 years": "No experience needed",
    "6 months+": "6 months+",
    "6 months": "6 months+",
    "1+ years": "1+ years",
    "1+ year": "1+ years",
    "1 year": "1+ years",
    "2+ years": "2+ years",
    "2 years": "2+ years",
    "3+ years": "3+ years",
    "3 years": "3+ years",
    "4+ years": "4+ years",
    "4 years": "4+ years",
    "5+ years": "5+ years",
    "5 years": "5+ years",
    "7+ years": "7+ years",
    "7 years": "7+ years",
    "10+ years": "10+ years",
    "10 years": "10+ years",
}


def _normalize_experience_years(raw_val: str) -> str:
    s = " ".join((raw_val or "").split()).strip()
    if not s:
        return ""
    low = s.lower()
    if low in ("not specified", "n/a", "none", "unknown", "unspecified", "-"):
        return ""
    if low in _STANDARD_EXP_YEARS:
        return _STANDARD_EXP_YEARS[low]
    # Keep custom stated ranges like "3–5 years" or "2-3 years" (max 40 chars)
    return s[:40]


def format_job_output(raw: JobAiExtraction, item: ScoutItem, deadline_ad: str = "") -> WriterSeoOutput:
    """Store the whole job notice in summary_en (up to 15000 chars) and leave secondary fields empty."""
    from scout import _is_generic_title, _looks_like_company_name, _usable_org

    source_blob = f"{item.title}\n{item.organization}\n{item.raw_text}"
    ai_title = " ".join((raw.job_title or "").split()).strip(" -–|:")
    if (
        ai_title
        and appears_in_page_text(ai_title, source_blob)
        and not _is_generic_title(ai_title)
        and not _looks_like_company_name(ai_title)
    ):
        resolved_title = ai_title[:180]
    else:
        resolved_title = ""

    ai_company = " ".join((raw.company_name or "").split()).strip(" -–|:")
    if (
        ai_company
        and appears_in_page_text(ai_company, source_blob)
        and _usable_org(ai_company, page_url=item.source_url)
    ):
        resolved_company = ai_company[:160]
    else:
        resolved_company = ""

    resolved_category = _resolve_valid_category(raw.category)
    resolved_vacancy_count = _normalize_vacancy_count(raw.vacancy_count) or _normalize_vacancy_count(
        item.vacancy_count or ""
    )
    resolved_gender = _normalize_gender(raw.gender, source_blob) or _normalize_gender(
        item.gender or "", source_blob
    )
    resolved_experience_years = _normalize_experience_years(raw.experience_years) or _normalize_experience_years(
        item.experience_years or ""
    )

    from config import sanitize_contact_phone

    raw_phone = sanitize_contact_phone(raw.contact_phone) or sanitize_contact_phone(
        getattr(item, "contact_phone", "") or ""
    )
    resolved_contact_phone = ""
    if raw_phone:
        phone_digits = re.sub(r"\D", "", raw_phone)
        source_digits = re.sub(r"\D", "", source_blob)
        if len(phone_digits) >= 7 and phone_digits in source_digits:
            resolved_contact_phone = raw_phone

    eff_title = resolved_title or item.title
    eff_company = resolved_company or item.organization
    eff_category = resolved_category or item.category

    full_cleaned = _clean_full_details(raw.full_details)
    full_cleaned = ensure_body_links_preserved(
        full_cleaned,
        item.raw_text,
        page_url=item.source_url,
        extra_emails=[item.application_email] if item.application_email else None,
    )
    text_truncated = len(full_cleaned) > 15000 or bool(getattr(item, "source_text_truncated", False))
    summary_en = full_cleaned[:15000]

    # Keep responsibilities/requirements in memory only for skill detection
    mem_resps = _clean_items(raw.responsibilities, limit=15)
    mem_reqs = _clean_items(raw.requirements, limit=15)
    skill_probe = "\n".join([eff_title, summary_en, " ".join(mem_resps), " ".join(mem_reqs)])
    dict_skills = extract_dictionary_skills(skill_probe)
    skills = list(dict.fromkeys(_clean_items(raw.skills, limit=12) + dict_skills))[:15]

    dl_text = f" Deadline: {deadline_ad}." if deadline_ad else ""
    seo_title = (raw.seo_title.strip() or f"{eff_title[:46].strip()} | JobsGhar")[:60]
    meta_desc = (
        raw.meta_description.strip()
        or f"{eff_company} — {eff_title} ({item.location}).{dl_text} Verified details on JobsGhar."
    )[:155]
    slug = slugify(raw.slug or f"{eff_company}-{eff_title}", 72)
    keywords = list(
        dict.fromkeys(_clean_items(raw.keywords, limit=8) + skills[:4] + [eff_category, f"{item.location} Nepal"])
    )[:12]

    locked_ref = item.reference_number or item.notice_number or ""
    locked_apply = item.apply_url or ""
    apply_via = bool(getattr(item, "apply_via_portal", False))
    locked_docs = list(item.document_links or [])
    locked_refs = list(item.reference_links or [])
    missing_apply = not bool(locked_apply or item.application_email or apply_via)
    missing_ref = not bool(locked_ref)

    return WriterSeoOutput(
        summary_en=summary_en,
        summary_np="",
        requirements=[],
        requirements_text="",
        skills=skills,
        about_company="",
        how_to_apply="",
        seo_title=seo_title,
        meta_description=meta_desc,
        slug=slug,
        keywords=keywords,
        social_caption_fb="",
        social_caption_tg="",
        overview="",
        responsibilities=mem_resps,
        extracted_title=resolved_title,
        extracted_company=resolved_company,
        extracted_category=resolved_category,
        extracted_vacancy_count=resolved_vacancy_count,
        extracted_gender=resolved_gender,
        extracted_experience_years=resolved_experience_years,
        extracted_contact_phone=resolved_contact_phone,
        text_truncated=text_truncated,
        original_source_url=item.source_url,
        apply_url=locked_apply,
        apply_via_portal=apply_via,
        document_links=locked_docs,
        reference_links=locked_refs,
        reference_number=locked_ref,
        notice_subtype=item.notice_subtype or "",
        application_email=item.application_email or "",
        closing_time=item.closing_time or "",
        issuing_organization=item.issuing_organization or eff_company,
        issuer_type=getattr(item, "issuer_type", "unknown") or "unknown",
        apply_route=getattr(item, "apply_route", "none") or "none",
        priority_rank=int(getattr(item, "priority_rank", 3) or 3),
        access_note=item.access_note or "",
        missing_apply_url=missing_apply,
        missing_docs=not bool(locked_docs),
        missing_ref_no=missing_ref,
    )


_MD_LINK_RE = re.compile(r"\[([^\]]{1,120})\]\((https?://[^)\s]+)\)")
_BARE_URL_RE = re.compile(r"https?://[^\s<>()\[\]\"']+")
_BODY_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b")


def ensure_body_links_preserved(
    summary_en: str,
    source_text: str,
    page_url: str = "",
    extra_emails: list[str] | None = None,
) -> str:
    """
    Deterministic post-check: if the AI rewrite dropped any non-junk URL or email
    that appeared in the original body text, re-insert it into summary_en.
    """
    from link_extractor import _clean_non_generic_label, is_junk_link

    out = (summary_en or "").strip()
    src = source_text or ""
    out_low = out.lower()

    found_urls: list[tuple[str, str]] = []
    seen_norm: set[str] = set()

    for m in _MD_LINK_RE.finditer(src):
        lbl = " ".join(m.group(1).split()).strip()
        url = m.group(2).strip().rstrip(".,;)")
        norm = url.rstrip("/").lower()
        if norm in seen_norm or is_junk_link(url, lbl, page_url):
            continue
        seen_norm.add(norm)
        found_urls.append((_clean_non_generic_label(lbl, url), url))

    for m in _BARE_URL_RE.finditer(src):
        url = m.group(0).strip().rstrip(".,;)")
        norm = url.rstrip("/").lower()
        if norm in seen_norm or is_junk_link(url, "", page_url):
            continue
        seen_norm.add(norm)
        found_urls.append((_clean_non_generic_label("", url), url))

    found_emails: list[str] = []
    for em in list(_BODY_EMAIL_RE.findall(src)) + list(extra_emails or []):
        em_clean = (em or "").strip().lower()
        if em_clean and em_clean != "undefined" and em_clean not in found_emails and not em_clean.endswith((".png", ".jpg", ".webp")):
            found_emails.append(em_clean)

    missing_lines: list[str] = []
    for lbl, url in found_urls:
        norm = url.rstrip("/").lower()
        if norm not in out_low:
            missing_lines.append(f"- [{lbl}]({url})")
    for em in found_emails:
        if em not in out_low:
            missing_lines.append(f"- Email: {em}")

    if not missing_lines:
        return out
    addition = "\n".join(missing_lines)
    if "## links & contact" in out_low:
        return f"{out}\n{addition}".strip()
    return f"{out}\n\n## Links & Contact\n{addition}".strip()


def format_tender_output(raw: TenderAiExtraction, item: ScoutItem, deadline_ad: str = "") -> WriterSeoOutput:
    """Store the whole tender notice in summary_en (up to 15000 chars) and leave secondary fields empty."""
    from scout import _is_generic_title, _usable_org

    source_blob = f"{item.title}\n{item.organization}\n{item.raw_text}"
    ai_title = " ".join((raw.tender_title or "").split()).strip(" -–|:")
    if ai_title and appears_in_page_text(ai_title, source_blob) and not _is_generic_title(ai_title):
        resolved_title = ai_title[:180]
    else:
        resolved_title = ""

    ai_entity = " ".join((raw.procuring_entity or "").split()).strip(" -–|:")
    if ai_entity and appears_in_page_text(ai_entity, source_blob) and _usable_org(ai_entity, page_url=item.source_url):
        resolved_entity = ai_entity[:160]
    else:
        resolved_entity = ""

    ai_dl = (raw.closing_date_ad or "").strip()
    resolved_dl, resolved_dl_bs = normalize_ad_or_bs_date(ai_dl)

    ai_loc = " ".join((raw.project_location or "").split()).strip(" -–|,:")
    if ai_loc and appears_in_page_text(ai_loc, source_blob):
        resolved_location = normalize_nepal_location(ai_loc)
    else:
        resolved_location = ""

    ai_notice = " ".join((raw.notice_number or "").split()).strip()[:80]
    resolved_notice = ai_notice if (ai_notice and appears_in_page_text(ai_notice, source_blob)) else ""

    eff_title = resolved_title or item.title
    eff_entity = resolved_entity or item.organization
    eff_loc = resolved_location or item.location
    norm_item_dl, _ = normalize_ad_or_bs_date(deadline_ad)
    eff_dl = norm_item_dl or resolved_dl

    full_cleaned = _clean_full_details(raw.full_details)
    full_cleaned = ensure_body_links_preserved(
        _clean_full_details(raw.full_details),
        item.raw_text,
        page_url=item.source_url,
        extra_emails=[item.application_email] if item.application_email else None,
    )
    text_truncated = len(full_cleaned) > 15000 or bool(getattr(item, "source_text_truncated", False))
    summary_en = full_cleaned[:15000]

    dl_text = f" Closing: {eff_dl}." if eff_dl else ""
    seo_title = (raw.seo_title.strip() or f"{eff_title[:46].strip()} | JobsGhar")[:60]
    meta_desc = (
        raw.meta_description.strip()
        or f"{eff_entity} — {eff_title} ({eff_loc}).{dl_text} Tender notice on JobsGhar."
    )[:155]
    slug = slugify(raw.slug or f"{eff_entity}-{eff_title}", 72)
    keywords = list(
        dict.fromkeys(_clean_items(raw.keywords, limit=8) + [item.category, f"{eff_loc} Nepal", "Nepal Tender"])
    )[:12]

    locked_ref = item.reference_number or resolved_notice or item.notice_number or ""
    locked_apply = item.apply_url or ""
    apply_via = bool(getattr(item, "apply_via_portal", False))
    locked_docs = list(item.document_links or [])
    locked_refs = list(item.reference_links or [])

    # Build deterministic submission details for how_to_apply (email, subject format, postal address, phone, deadline+time)
    sub_parts: list[str] = []
    if item.application_email:
        sub_parts.append(f"Email: {item.application_email}")
    m_subj = re.search(r"(?:email\s+subject|subject\s+line)\s*[:\-]\s*([^\n]{3,100})", item.raw_text or "", re.I)
    if m_subj:
        sub_parts.append(f"Email subject: {m_subj.group(1).strip()}")
    if item.contact_phone:
        sub_parts.append(f"Phone: {item.contact_phone}")
    m_addr = re.search(r"(?:postal\s+address|office\s+address|submit\s+(?:at|to))\s*[:\-]?\s*([^\n]{6,120})", item.raw_text or "", re.I)
    if m_addr:
        sub_parts.append(f"Address: {m_addr.group(1).strip()}")
    if eff_dl:
        time_part = f" {item.closing_time}" if item.closing_time else ""
        sub_parts.append(f"Deadline: {eff_dl}{time_part}")
    how_to_apply_text = " | ".join(sub_parts)[:1400]

    docs_mentioned = bool(
        re.search(
            r"\b(?:tor|terms\s+of\s+reference|rfp|rfq\s+document|eoi\s+document|bidding\s+document|"
            r"annex|specifications?|download\s+(?:the\s+)?(?:document|form|notice)|attached)\b",
            f"{eff_title}\n{item.raw_text or ''}",
            re.I,
        )
    )
    from config import classify_apply_route, classify_issuer, classify_work_type

    eff_issuer_type = classify_issuer(eff_entity, item.source_url, item.raw_text)
    route, rank = classify_apply_route(
        apply_url=locked_apply,
        application_email=item.application_email or "",
        contact_phone=item.contact_phone or "",
        apply_via_portal=apply_via,
        how_to_apply=how_to_apply_text,
        text=item.raw_text,
    )

    return WriterSeoOutput(
        summary_en=summary_en,
        summary_np="",
        requirements=[],
        requirements_text="",
        skills=[],
        about_company="",
        how_to_apply=how_to_apply_text,
        seo_title=seo_title,
        meta_description=meta_desc,
        slug=slug,
        keywords=keywords,
        social_caption_fb="",
        social_caption_tg="",
        overview="",
        responsibilities=[],
        extracted_title=resolved_title,
        extracted_company=resolved_entity,
        extracted_location=resolved_location,
        extracted_deadline_ad=resolved_dl,
        extracted_deadline_bs=resolved_dl_bs,
        extracted_notice_number=locked_ref or resolved_notice,
        text_truncated=text_truncated,
        original_source_url=item.source_url,
        apply_url=locked_apply,
        apply_via_portal=apply_via,
        document_links=locked_docs,
        reference_links=locked_refs,
        reference_number=locked_ref,
        notice_subtype=item.notice_subtype or "",
        application_email=item.application_email or "",
        closing_time=item.closing_time or "",
        issuing_organization=item.issuing_organization or eff_entity,
        issuer_type=eff_issuer_type,
        work_type=getattr(item, "work_type", "") or classify_work_type(eff_title, item.raw_text),
        apply_route=route,
        priority_rank=rank,
        access_note=item.access_note or "",
        missing_apply_url=not bool(locked_apply or item.application_email or apply_via or route == "direct"),
        missing_docs=bool(docs_mentioned and not locked_docs),
        missing_ref_no=not bool(locked_ref),
    )


_DEVANAGARI_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")
_BLOG_FIGURE_RE = re.compile(
    r"(?:"
    r"(?:rs\.?|npr\.?|nrs\.?|रु\.?)\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:lakh|lakhs|crore|crores|thousand|k|m))?"
    r"|\b\d+(?:\.\d+)?\s*%"
    r"|\b\d{1,4}(?:\s*[-–to]+\s*\d{1,4})?\s+(?:years?|yrs?|months?|weeks?|days?|marks?|mcqs?|questions?|percent|lakh|lakhs|crore|crores)\b"
    r"|\b(?:section|rule|article|clause)\s+\d+[a-z]?\b"
    r"|\b(?:20\d{2}|19\d{2})\b"
    r")",
    re.I,
)


_WORD_NUMBER_MAP: dict[str, str] = {
    "ten": "10",
    "eleven": "11",
    "twelve": "12",
    "thirteen": "13",
    "fourteen": "14",
    "fifteen": "15",
    "sixteen": "16",
    "seventeen": "17",
    "eighteen": "18",
    "nineteen": "19",
    "twenty": "20",
    "twenty-five": "25",
    "thirty": "30",
    "thirty-five": "35",
    "forty": "40",
    "forty-five": "45",
    "fifty": "50",
    "sixty": "60",
    "seventy": "70",
    "seventy-five": "75",
    "eighty": "80",
    "ninety": "90",
    "hundred": "100",
    "thousand": "1000",
    "lakh": "100000",
    "crore": "10000000",
}
_WORD_NUMBER_PHRASE_RE = re.compile(
    r"\b("
    r"(?:(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|eighteen|"
    r"twenty(?:-five)?|thirty(?:-five)?|forty(?:-five)?|fifty|sixty|seventy(?:-five)?|eighty|ninety)\s+)?"
    r"(?:percent|per\s+cent|hundred|thousand|lakh|lakhs|crore|crores|"
    r"(?:ten|twelve|fifteen|eighteen|twenty(?:-five)?|thirty(?:-five)?|forty(?:-five)?|fifty|sixty|seventy|eighty|ninety)\s+"
    r"(?:years?|months?|weeks?|days?|marks?|mcqs?|questions?|percent|per\s+cent))"
    r"|hundreds\s+of|thousands\s+of|lakhs\s+of"
    r")\b",
    re.I,
)
_UNSUPPORTED_CLAIM_RE = re.compile(
    r"\b("
    r"most\s+(?:successful\s+)?(?:candidates|applicants|job\s+seekers|students|bidders)"
    r"|(?:the\s+)?majority\s+of\s+(?:candidates|applicants|employers|recruiters|bidders|students)"
    r"|almost\s+all\s+(?:candidates|applicants|employers|bidders)"
    r"|a\s+(?:large|high|significant)\s+(?:percentage|proportion|number)\s+of\s+(?:candidates|applicants|bidders|employers)"
    r"|many\s+candidates\s+fail"
    r"|nearly\s+every\s+(?:candidate|applicant|employer)"
    r")\b",
    re.I,
)


def _strip_sources_and_urls_for_figure_check(body: str) -> str:
    """Remove the Sources section, markdown link targets, and ordered list numbers before checking figures."""
    parts = re.split(r"(?im)^##\s+sources\b", body or "", maxsplit=1)
    main_body = parts[0]
    # Remove markdown link URLs while keeping link labels
    main_body = re.sub(r"\]\([^)]+\)", "]", main_body)
    # Remove leading ordered-list item numbers (e.g. "1. ", "2) ") and "Information checked on YYYY-MM-DD"
    main_body = re.sub(r"(?m)^\s*\d+[.)]\s+", "", main_body)
    main_body = re.sub(r"information\s+checked\s+on\s+\d{4}-\d{2}-\d{2}", "", main_body, flags=re.I)
    return main_body


def check_blog_figures_against_sources(
    body_markdown: str,
    fetched_sources: list[dict[str, str]],
) -> list[str]:
    """
    Check every factual figure (numeric or written as words) and generalization claim
    in the generated blog article against the fetched source text.
    Returns a deduplicated list of 'Check this figure: ...' / 'Check this claim: ...' notes.
    """
    norm_sources = " ".join(
        str(s.get("text") or "").translate(_DEVANAGARI_DIGITS).replace(",", "")
        for s in (fetched_sources or [])
    ).lower()
    probe = _strip_sources_and_urls_for_figure_check(body_markdown).translate(_DEVANAGARI_DIGITS)

    flagged: list[str] = []
    seen_norm: set[str] = set()

    # 1. Numeric figures
    for m in _BLOG_FIGURE_RE.finditer(probe):
        raw_fig = " ".join(m.group(0).split()).strip(" .,:;")
        nums = re.findall(r"\d+(?:\.\d+)?", raw_fig.replace(",", ""))
        if not nums:
            continue
        is_currency_pct_or_law = bool(
            re.search(r"(?:rs\.?|npr|nrs|%|section|rule|article|clause|lakh|crore|marks?|mcqs?)", raw_fig, re.I)
        )
        if not is_currency_pct_or_law and len(nums) == 1 and len(nums[0]) == 1 and int(float(nums[0])) <= 5:
            continue
        key = f"fig:{raw_fig.lower()}"
        if key in seen_norm:
            continue
        if not norm_sources or not all(n in norm_sources for n in nums):
            seen_norm.add(key)
            flagged.append(f"Check this figure: {raw_fig}")
            if len(flagged) >= 15:
                return flagged

    # 2. Numbers written as words (e.g. 'eighty percent', 'thirty days', 'thousands of')
    for m in _WORD_NUMBER_PHRASE_RE.finditer(probe):
        phrase = " ".join(m.group(0).split()).strip(" .,:;")
        low = phrase.lower()
        if low in ("percent", "per cent", "hundred", "thousand", "lakh", "lakhs", "crore", "crores"):
            continue  # bare unit without a quantity word
        key = f"wfig:{low}"
        if key in seen_norm:
            continue
        # Check if exact phrase or its digit equivalent exists in source text
        matched_in_source = low in norm_sources
        if not matched_in_source:
            for w, digit in _WORD_NUMBER_MAP.items():
                if re.search(rf"\b{re.escape(w)}\b", low) and digit in norm_sources:
                    matched_in_source = True
                    break
        if not matched_in_source:
            seen_norm.add(key)
            flagged.append(f"Check this figure: {phrase}")
            if len(flagged) >= 15:
                return flagged

    # 3. Unsupported generalization claims (e.g. 'most successful candidates')
    for m in _UNSUPPORTED_CLAIM_RE.finditer(probe):
        claim = " ".join(m.group(0).split()).strip(" .,:;")
        key = f"claim:{claim.lower()}"
        if key in seen_norm:
            continue
        if not norm_sources or claim.lower() not in norm_sources:
            seen_norm.add(key)
            flagged.append(f"Check this claim: {claim}")
            if len(flagged) >= 15:
                return flagged

    return flagged


def format_blog_output(raw: BlogAiExtraction, item: ScoutItem) -> WriterSeoOutput:
    """Build blog output preserving ## and ### markdown headings (cap 28,000 chars so 1,800 words never truncate)."""
    body = (raw.body_markdown or "").strip()[:28000]
    seo_title = (raw.seo_title.strip() or f"{item.title[:46].strip()} | JobsGhar")[:60]
    meta_desc = (raw.meta_description.strip() or f"{item.title} — practical career guide for Nepal on JobsGhar.")[:155]
    slug = slugify(raw.slug or item.title, 72)
    keywords = list(
        dict.fromkeys(_clean_items(raw.keywords, limit=8) + (item.keywords_hint or []) + [item.category, "JobsGhar"])
    )[:12]
    return WriterSeoOutput(
        summary_en=body,
        summary_np=(raw.summary_np or "").strip()[:4000],
        requirements=[],
        requirements_text="",
        skills=[],
        about_company="",
        how_to_apply="Explore free ATS-ready templates at https://jobsghar.com/resume-builder",
        seo_title=seo_title,
        meta_description=meta_desc,
        slug=slug,
        keywords=keywords,
        social_caption_fb="",
        social_caption_tg="",
        overview="",
        responsibilities=[],
    )


def _sanitize_error(exc: Exception, api_key: str) -> str:
    msg = f"{type(exc).__name__}: {exc}"
    if api_key:
        msg = msg.replace(api_key, "***")
    return msg


def _jobsghar_next_step_link(category: str) -> tuple[str, str]:
    cat_low = (category or "").lower()
    if "tender" in cat_low or "e-gp" in cat_low:
        return "Browse Verified Nepal Tenders on JobsGhar", "/tenders"
    if "cv" in cat_low or "cover letter" in cat_low or "resume" in cat_low:
        return "Build an ATS-Ready CV with JobsGhar's Free Resume Builder", "/resume-builder"
    return "Browse Verified Jobs in Nepal on JobsGhar", "/jobs"


def _build_blog_sources_context(fetched_sources: list[dict[str, Any]], today_str: str) -> str:
    src_blocks = []
    for idx, src in enumerate(fetched_sources, 1):
        tags: list[str] = []
        if src.get("kind") == "local":
            tags.append("local reference file — primary")
        if src.get("unofficial"):
            tags.append("unofficial source — cite as unofficial source")
        origin_tag = f" ({'; '.join(tags)})" if tags else ""
        src_blocks.append(
            f"[Source {idx}{origin_tag}]\n"
            f"Title: {src.get('title', src.get('url', ''))}\n"
            f"URL: {src.get('url', '')}\n"
            f"Checked on: {src.get('fetched_on', today_str)}\n"
            f"Text:\n{str(src.get('text', ''))[:7000]}\n"
        )
    return "\n---\n".join(src_blocks)


def expand_blog_draft(
    item: ScoutItem,
    existing_draft: WriterSeoOutput,
    feedback: str = "",
) -> tuple[Optional[WriterSeoOutput], Optional[str]]:
    """
    Deepen an existing 800-1,199 word blog draft without rewriting from scratch.
    Sends Gemini the existing draft + the exact same source material and asks it to
    expand the thinnest sections (worked examples, checklists, step-by-step, common
    mistakes, FAQ) using ONLY facts present in the sources.
    """
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model_name = os.getenv("GEMINI_TEXT_MODEL", DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL
    if not api_key:
        return None, "Skipped: GEMINI_API_KEY is not set"

    fetched_sources = item.fetched_sources or []
    if not fetched_sources:
        return None, "Needs source material"

    try:
        from google import genai  # type: ignore
        from google.genai import types  # type: ignore
        from config import today_nepal_ad

        today_str = today_nepal_ad().isoformat()
        reader = item.blog_reader or "Nepal job seekers and professionals"
        cta_label, cta_path = _jobsghar_next_step_link(item.category)
        sources_context = _build_blog_sources_context(fetched_sources, today_str)
        current_words = len(re.findall(r"\S+", (existing_draft.summary_en or "").strip()))

        prompt = (
            "You are JobsGhar's senior editorial writer expanding an existing draft that is slightly too short.\n"
            f"The current draft is {current_words} words. Expand it to 1,400 to 1,700 words (strictly >= 1,200 words).\n"
            "Do NOT rewrite from scratch or discard good sections. Keep the structure and deepen ONLY the thinnest sections: "
            "the step-by-step explanation, worked Nepal example, common mistakes, checklist, and Frequently Asked Questions.\n"
            "STRICT FACTUALITY RULES:\n"
            "- Use ONLY facts, rules, steps, dates, fees, and numbers explicitly present in the provided source text below.\n"
            "- NEVER invent statistics, studies, salaries, fees, dates, or unsupported claims.\n"
            "- Keep all required sections: intro, `## Key Points`, step-by-step `##`/`###` headings, `## Example: ...`, "
            "`## Common Mistakes and How to Avoid Them`, `## Checklist`, `## Frequently Asked Questions`, "
            f"`## Next Step` with `[{cta_label}]({cta_path})`, and `## Sources` (marking any unofficial source as `(unofficial source)`) "
            f"ending with `Information checked on {today_str}`.\n"
            "- NEVER use markdown tables (`| col | col |`).\n"
            + (f"- Issues to fix from previous check: {feedback}\n" if feedback else "")
            + f"\nTopic: {item.title}\nTarget reader: {reader}\nCategory: {item.category}\n\n"
            f"EXISTING DRAFT TO EXPAND:\n{existing_draft.summary_en}\n\n"
            f"PROVIDED REFERENCE SOURCES:\n{sources_context}\n"
        )

        client = genai.Client(api_key=api_key)
        resp = call_gemini_with_rate_limit(
            lambda: client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=BlogAiExtraction,
                    temperature=0.3,
                ),
            ),
            label=f"BLOG EXPAND '{item.title[:40]}'",
            api_key=api_key,
        )
        parsed = BlogAiExtraction.model_validate_json(resp.text)
        return format_blog_output(parsed, item), None
    except Exception as exc:
        err_detail = f"{type(exc).__name__}: {str(exc)[:240]}"
        print(f"[GEMINI ERROR] BLOG EXPAND '{item.title[:56]}': {err_detail}")
        return None, f"Gemini error: {err_detail}"


MIN_BLOG_WORDS = 1200

_LEGAL_SAFETY_RE = re.compile(
    r"\b(?:foreign\s+employment|dofe|manpower|recruiting\s+agenc|visa|scam|fraud|safety|"
    r"law|legal|labor\s+act|labour\s+act|tax|ssf|social\s+security|contract|dispute|complaint)\b",
    re.I,
)

LEGAL_SAFETY_PROMPT_RULE = (
    "- LEGAL / SAFETY / FOREIGN-EMPLOYMENT RULE: Do NOT invent any URLs, phone numbers, "
    "law/section numbers, fees, or office names. Say 'verify with the relevant government department' "
    "instead. Keep claims general unless explicitly stated in the provided source text.\n"
)


def is_legal_or_safety_topic(item: ScoutItem) -> bool:
    probe = f"{item.title} {item.category} {' '.join(item.keywords_hint or [])}"
    return bool(_LEGAL_SAFETY_RE.search(probe))


def _count_words(text: str) -> int:
    return len(re.findall(r"\S+", (text or "").strip()))


class BlogOutlineAi(BaseModel):
    intro_focus: str = ""
    section_headings: list[str] = Field(default_factory=list)
    faq_questions: list[str] = Field(default_factory=list)
    conclusion_focus: str = ""
    seo_title: str = ""
    meta_description: str = ""
    slug: str = ""
    keywords: list[str] = Field(default_factory=list)
    summary_np: str = ""


class BlogSectionAi(BaseModel):
    content_markdown: str = ""


def generate_blog_section_by_section(
    item: ScoutItem,
    *,
    outline_fn: Callable[[str], BlogOutlineAi],
    section_fn: Callable[[str, str], str],
    expand_section_fn: Callable[[str, str, int], str],
    today_str: str = "",
) -> WriterSeoOutput:
    """
    Generate a blog post section by section:
      1. Outline (intro, 6-8 H2 sections, FAQ with 4-5 questions, conclusion)
      2. Write each section at 150-250 words
      3. Join and verify >= 1200 words; if short, expand ONLY the shortest sections.
    """
    from config import today_nepal_ad

    date_str = today_str or today_nepal_ad().isoformat()
    reader = item.blog_reader or "Nepal job seekers and professionals"
    cta_label, cta_path = _jobsghar_next_step_link(item.category)
    fetched_sources = item.fetched_sources or []
    sources_context = _build_blog_sources_context(fetched_sources, date_str)
    legal_rule = LEGAL_SAFETY_PROMPT_RULE if is_legal_or_safety_topic(item) else ""

    outline_prompt = (
        "Create a clear, practical outline for a Nepal career/tender guide.\n"
        "Return:\n"
        "- `intro_focus`: 1 sentence describing the intro.\n"
        "- `section_headings`: 6 to 8 concise H2 headings (start with 'Key Points' and include 'Common Mistakes and How to Avoid Them' and 'Checklist').\n"
        "- `faq_questions`: 4 to 5 real reader questions.\n"
        "- `conclusion_focus`: 1 sentence describing the conclusion.\n"
        f"{legal_rule}"
        f"Topic: {item.title}\nTarget reader: {reader}\nCategory: {item.category}\n"
        f"Sources:\n{sources_context[:6000]}\n"
    )
    outline = outline_fn(outline_prompt)

    headings = [h.strip().lstrip("#").strip() for h in (outline.section_headings or []) if str(h).strip()]
    if len(headings) < 6:
        defaults = [
            "Key Points",
            "Step-by-Step Verification Process",
            "Documents and Records to Check",
            "Red Flags and Warning Signs",
            "Example Scenario in Nepal",
            "Common Mistakes and How to Avoid Them",
            "Actionable Checklist",
        ]
        for d in defaults:
            if d not in headings and len(headings) < 6:
                headings.append(d)
    headings = headings[:8]

    faqs = [q.strip() for q in (outline.faq_questions or []) if str(q).strip()]
    while len(faqs) < 4:
        faqs.append(f"What should {reader} check before taking the next step on {item.title[:60]}?")
    faqs = faqs[:5]

    base_rules = (
        "Write 150 to 250 words in plain, clear English ONLY (no Nepali mixed in). "
        "Use ONLY facts from the provided sources; never invent statistics, salaries, fees, URLs, phone numbers, "
        "law numbers, or office names. Never use markdown tables (`| col |`).\n"
        f"{legal_rule}"
    )

    intro_text = section_fn(
        "Introduction",
        f"{base_rules}Write the introduction (150-250 words) for {reader} about: {item.title}. "
        f"Focus: {outline.intro_focus or 'Explain what this guide covers and why it matters.'}\n"
        f"Sources:\n{sources_context[:5000]}",
    ).strip()

    # Keep body H2 sections mutable so we can expand only the shortest ones if total < 1200
    body_sections: list[tuple[str, str]] = []
    for h in headings:
        sec_body = section_fn(
            h,
            f"{base_rules}Write ONLY the body content under heading `## {h}` (150-250 words; do NOT repeat the `## {h}` heading itself).\n"
            f"Topic: {item.title}\nSources:\n{sources_context[:5000]}",
        ).strip()
        sec_body = re.sub(rf"^\s*##\s+{re.escape(h)}\s*\n*", "", sec_body, flags=re.I).strip()
        body_sections.append((h, sec_body))

    faq_prompt = (
        f"{base_rules}Write ONLY the Q&A content for `## Frequently Asked Questions` (150-250 words; do NOT include the `## Frequently Asked Questions` heading) "
        f"answering these questions:\n" + "\n".join(f"- {q}" for q in faqs) + f"\nSources:\n{sources_context[:5000]}"
    )
    faq_body = section_fn("Frequently Asked Questions", faq_prompt).strip()
    faq_body = re.sub(r"^\s*##\s+Frequently Asked Questions\s*\n*", "", faq_body, flags=re.I).strip()

    conclusion_body = section_fn(
        "Conclusion",
        f"{base_rules}Write ONLY the body for `## Conclusion` (150-250 words; do NOT include the `## Conclusion` heading). "
        f"Focus: {outline.conclusion_focus or 'Summarize key takeaways and safe next steps.'}\n"
        f"Sources:\n{sources_context[:5000]}",
    ).strip()
    conclusion_body = re.sub(r"^\s*##\s+Conclusion\s*\n*", "", conclusion_body, flags=re.I).strip()

    next_step_block = f"## Next Step\n\nTake your next step on JobsGhar: [{cta_label}]({cta_path})."
    src_lines: list[str] = []
    for s in fetched_sources[:6]:
        s_title = str(s.get("title") or s.get("url") or "Official Reference").strip()
        s_url = str(s.get("url") or "").strip()
        unoff = " (unofficial source)" if s.get("unofficial") else ""
        if s_url.startswith(("http://", "https://")):
            src_lines.append(f"- [{s_title}]({s_url}){unoff}")
        else:
            src_lines.append(f"- {s_title}{unoff}")
    sources_block = (
        "## Sources\n\n"
        + ("\n".join(src_lines) if src_lines else "- Verified public guidance")
        + f"\n\nInformation checked on {date_str}"
    )

    def _assemble() -> str:
        parts = [intro_text]
        for heading, sec_text in body_sections:
            parts.append(f"## {heading}\n\n{sec_text}")
        parts.append(f"## Frequently Asked Questions\n\n{faq_body}")
        parts.append(f"## Conclusion\n\n{conclusion_body}")
        parts.append(next_step_block)
        parts.append(sources_block)
        return "\n\n".join(p for p in parts if p.strip()).strip()

    joined = _assemble()
    # If short (< 1200 words), expand ONLY the shortest sections (never rewrite the whole article)
    expanded_indices: set[int] = set()
    for _ in range(min(4, len(body_sections))):
        total_w = _count_words(joined)
        if total_w >= MIN_BLOG_WORDS:
            break
        candidates = [
            ( _count_words(body_sections[i][1]), i )
            for i in range(len(body_sections))
            if i not in expanded_indices
        ]
        if not candidates:
            break
        candidates.sort(key=lambda x: x[0])
        _, idx = candidates[0]
        expanded_indices.add(idx)
        h, cur_body = body_sections[idx]
        needed = max(150, MIN_BLOG_WORDS - total_w + 60)
        expanded_text = expand_section_fn(h, cur_body, needed).strip()
        if _count_words(expanded_text) > _count_words(cur_body):
            body_sections[idx] = (h, expanded_text)
            joined = _assemble()

    parsed = BlogAiExtraction(
        body_markdown=joined,
        summary_np=outline.summary_np,
        seo_title=outline.seo_title,
        meta_description=outline.meta_description,
        slug=outline.slug,
        keywords=outline.keywords,
    )
    return format_blog_output(parsed, item)


def generate_writer_seo(
    item: ScoutItem,
    deadline_ad: str,
    retry_feedback: str = "",
) -> tuple[Optional[WriterSeoOutput], Optional[str]]:
    """
    Extract structured fields with Gemini (default: gemini-3.5-flash-lite) and format for JobsGhar.
    - Enforces >= 5s spacing between Gemini calls and retries up to 5x on HTTP 429 / 503.
    - NEVER falls back to raw portal text or short stub blogs. If GEMINI_API_KEY is missing
      or Gemini fails after retries, prints the full error (never the key) and returns
      (None, reason) so the pipeline skips the item cleanly.
    """
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model_name = os.getenv("GEMINI_TEXT_MODEL", DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL
    fallback_model = get_configured_fallback_model()

    if not api_key:
        reason = "Skipped: GEMINI_API_KEY is not set"
        print(f"[GEMINI SKIP] {item.type.upper()} '{item.title[:60]}' -> {reason}")
        return None, reason

    try:
        from google import genai  # type: ignore
        from google.genai import types  # type: ignore

        client = genai.Client(api_key=api_key)

        def _make_call(contents: str, schema: Any, temp: float, lbl: str) -> Any:
            primary_fn = lambda: client.models.generate_content(
                model=model_name,
                contents=contents,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=schema,
                    temperature=temp,
                ),
            )
            fb_fn = (
                (lambda: client.models.generate_content(
                    model=fallback_model,
                    contents=contents,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=schema,
                        temperature=temp,
                    ),
                ))
                if (fallback_model and fallback_model != model_name)
                else None
            )
            return call_gemini_with_rate_limit(
                primary_fn,
                label=lbl,
                api_key=api_key,
                fallback_fn=fb_fn,
            )

        if item.type == "blog":
            from config import today_nepal_ad

            today_str = today_nepal_ad().isoformat()
            fetched_sources = item.fetched_sources or []

            if not fetched_sources:
                reason = "Needs source material"
                print(f"[BLOG SKIP] '{item.title[:60]}' -> {reason}")
                return None, reason

            def _outline_call(prompt_txt: str) -> BlogOutlineAi:
                resp = _make_call(prompt_txt, BlogOutlineAi, 0.3, f"BLOG OUTLINE '{item.title[:36]}'")
                return BlogOutlineAi.model_validate_json(resp.text)

            def _section_call(sec_name: str, prompt_txt: str) -> str:
                resp = _make_call(prompt_txt, BlogSectionAi, 0.3, f"BLOG SEC '{sec_name[:28]}'")
                return BlogSectionAi.model_validate_json(resp.text).content_markdown

            def _expand_section_call(sec_name: str, cur_body: str, needed_words: int) -> str:
                legal_rule = LEGAL_SAFETY_PROMPT_RULE if is_legal_or_safety_topic(item) else ""
                exp_prompt = (
                    f"Expand ONLY the section `## {sec_name}` by adding concrete Nepal detail, practical examples, "
                    f"and clear explanation so this section adds about {needed_words} words.\n"
                    "Do NOT rewrite other sections. Keep facts grounded in the sources.\n"
                    f"{legal_rule}\nCURRENT SECTION:\n{cur_body}\n"
                )
                resp = _make_call(exp_prompt, BlogSectionAi, 0.3, f"BLOG EXPAND SEC '{sec_name[:24]}'")
                return BlogSectionAi.model_validate_json(resp.text).content_markdown

            return generate_blog_section_by_section(
                item,
                outline_fn=_outline_call,
                section_fn=_section_call,
                expand_section_fn=_expand_section_call,
                today_str=today_str,
            ), None

        no_deadline_rule = (
            "7. No deadline is stated on the page: do NOT invent or mention any deadline or closing date.\n"
            if not deadline_ad
            else ""
        )

        if item.type == "tender":
            prompt = (
                "You are JobsGhar's newsroom editor preparing a complete, faithful Nepal tender notice.\n"
                "STRICT RULES FOR `full_details`:\n"
                "1. Put the WHOLE tender notice into `full_details`: description/overview, scope of work, "
                "eligibility/requirements, how to apply / bid submission instructions, about the procuring "
                "entity, and any other information on the page.\n"
                "2. Keep EVERY fact, number, date, IFB/NCB ID, fee, list item, and condition from the page. "
                "Do NOT summarise, shorten, or add anything that is not on the page.\n"
                "3. Only lightly change wording and sentence structure so it is clean and copyright-safe.\n"
                "4. Keep the source order and format sections with `## ` headings and `- ` bullets (never use `###`).\n"
                "5. Keep Nepali text in Nepali and English text in English.\n"
                "6. Leave out site menus, adverts, related jobs/tenders, share/login buttons, and cookie notices.\n"
                "7. Keep EVERY URL, markdown link `[label](url)`, email address, and phone number that appears inside the body text EXACTLY as given at the same place. Never invent or drop a URL.\n"
                f"{no_deadline_rule}"
                "Also extract exact `tender_title`, `procuring_entity`, `project_location` (the district, municipality, "
                "or project site stated in the notice — not Kathmandu unless the project is actually in Kathmandu), "
                "`closing_date_ad` (YYYY-MM-DD in AD if stated; never put a BS date as AD), "
                "and `notice_number` verbatim from the page text (never use 'Nepal e-GP', 'Public Procurement', "
                "or 'PPMO' unless PPMO itself is the procuring entity).\n\n"
                f"Candidate Title: {item.title or 'Not stated'}\n"
                f"Candidate Procuring Entity: {item.organization or 'Not stated'}\n"
                f"Location: {item.location}\n"
                f"Notice/IFB #: {item.notice_number or 'Not stated'} | Budget: {item.estimated_budget or 'Not stated'}\n"
                f"Deadline (AD): {deadline_ad or 'Not stated'} | Deadline (BS): {(item.deadline_bs if deadline_ad else None) or 'Not stated'}\n"
                f"Source: {item.source_name} ({item.source_url})\n"
                f"Reference #: {item.reference_number or item.notice_number or 'Not stated'} | Subtype: {item.notice_subtype or 'Not stated'}\n"
                f"Harvested Links (do NOT invent URLs): {', '.join(str(c.get('url', '')) for c in (item.harvested_links or [])[:10]) or 'None'}\n\n"
                f"Extracted source page text:\n{item.raw_text[:20000]}\n"
            )
            resp = _make_call(prompt, TenderAiExtraction, 0.2, f"TENDER '{item.title[:48]}'")
            parsed = TenderAiExtraction.model_validate_json(resp.text)
            return format_tender_output(parsed, item, deadline_ad=deadline_ad), None

        # Job extraction
        dict_skills = extract_dictionary_skills(f"{item.title}\n{item.raw_text}")
        allowed_cats = ", ".join(JOB_CATEGORIES)
        prompt = (
            "You are JobsGhar's newsroom editor preparing a complete, faithful Nepal job notice.\n"
            "STRICT RULES FOR `full_details`:\n"
            "1. Put the WHOLE job notice into `full_details`: description, duties/responsibilities, "
            "requirements/eligibility, how to apply / notice instructions, about the organization, "
            "and any other information on the page.\n"
            "2. Keep EVERY fact, number, date, list item, and condition from the page. "
            "Do NOT summarise, shorten, or add anything that is not on the page.\n"
            "3. Only lightly change wording and sentence structure so it is clean and copyright-safe.\n"
            "4. Keep the source order and format sections with `## ` headings and `- ` bullets (never use `###`).\n"
            "5. Keep Nepali text in Nepali and English text in English.\n"
            "6. Leave out site menus, adverts, related jobs, share/login buttons, and cookie notices.\n"
            "7. Keep EVERY URL, markdown link `[label](url)`, email address, and phone number that appears inside the body text EXACTLY as given at the same place. Never invent or drop a URL.\n"
            f"{no_deadline_rule}"
            "Also extract:\n"
            "- `job_title` and `company_name` ONLY if they appear verbatim in the page text (never put the "
            "company name as `job_title`, never put the job portal name, LinkedIn/Facebook, or 'Detail' as `company_name`).\n"
            f"- `category` as EXACTLY one of: {allowed_cats} (use 'Skilled & Field' for drivers, delivery riders, security guards, cooks/kitchen helpers, waiters, cleaners, helpers, electricians, plumbers, mechanics, carpenters, masons, welders, tailors, factory/warehouse workers, and peons; keep 'IT', 'Banking & Finance', etc. for office roles).\n"
            "- `skills`: explicit technical/domain skill keywords stated on the page.\n"
            "- `vacancy_count`: number of open positions ONLY when explicitly stated (e.g. '1', '3', '15'); empty string otherwise. Never guess.\n"
            "- `gender`: ONLY when explicitly stated on the notice ('All genders', 'Female only', 'Male only', or "
            "'Female candidates encouraged'). NEVER guess and NEVER infer gender from the job title or pronouns; leave empty otherwise.\n"
            "- `experience_years`: required years of experience ONLY when explicitly stated (e.g. 'No experience needed', "
            "'6 months+', '1+ years', '2+ years', '3–5 years'); empty string otherwise. Never guess.\n"
            "- `contact_phone`: employer phone number ONLY if explicitly printed in the notice (7-20 chars: digits, spaces, +, -); empty string otherwise. Never guess.\n\n"
            f"Candidate Title: {item.title}\n"
            f"Candidate Company: {item.organization or 'Not stated'}\n"
            f"Location: {item.location}\n"
            f"Employment Type: {item.job_type} | Experience: {item.experience_level}\n"
            f"Education: {item.education or 'Not stated'} | Vacancy Count: {item.vacancy_count or 'Not stated'}\n"
            f"Salary: {item.salary or 'Not stated'}\n"
            f"Deadline (AD): {deadline_ad or 'Not stated'} | Deadline (BS): {(item.deadline_bs if deadline_ad else None) or 'Not stated'}\n"
            f"Detected skills: {', '.join(dict_skills) if dict_skills else 'None'}\n"
            f"Source: {item.source_name} ({item.source_url})\n"
            f"Reference #: {item.reference_number or item.notice_number or 'Not stated'} | Apply URL: {item.apply_url or 'Not stated'}\n"
            f"Harvested Links (do NOT invent URLs): {', '.join(str(c.get('url', '')) for c in (item.harvested_links or [])[:10]) or 'None'}\n\n"
            f"Extracted source page text:\n{item.raw_text[:20000]}\n"
        )
        resp = _make_call(prompt, JobAiExtraction, 0.2, f"JOB '{item.title[:48]}'")
        parsed = JobAiExtraction.model_validate_json(resp.text)
        return format_job_output(parsed, item, deadline_ad=deadline_ad), None
    except Exception as exc:
        err_detail = _sanitize_error(exc, api_key)
        print(f"[GEMINI ERROR] model={model_name} | {item.type.upper()} '{item.title[:60]}' -> {err_detail}")
        return None, f"Skipped: Gemini call failed ({err_detail})"

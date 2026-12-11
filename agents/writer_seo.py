"""Writer & SEO agent: fixed JobsGhar formatting built in Python from structured Gemini extraction."""

from __future__ import annotations

import os
import re
import time
from typing import Any, Callable, Optional, TypeVar
from pydantic import BaseModel, Field

from config import JOB_CATEGORIES, ScoutItem, extract_dictionary_skills, slugify

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"

_T = TypeVar("_T")
_LAST_GEMINI_CALL_AT: float = 0.0


def _is_retryable_gemini_error(exc: Exception) -> bool:
    msg = f"{type(exc).__name__}: {exc}".upper()
    return (
        "429" in msg
        or "503" in msg
        or "RESOURCE_EXHAUSTED" in msg
        or "UNAVAILABLE" in msg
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
            return min(65.0, max(5.0, float(m.group(1)) + 1.0))
        except ValueError:
            pass
    return min(60.0, base * (2 ** attempt))


def call_gemini_with_rate_limit(
    fn: Callable[[], _T],
    *,
    label: str = "gemini",
    api_key: str = "",
    max_retries: int = 3,
) -> _T:
    """
    Enforce at least GEMINI_MIN_INTERVAL_SEC (default 5.0s) between Gemini calls to stay within
    the 15 RPM free-tier limit, and retry up to 3 times on HTTP 429 / 503 errors.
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
        try:
            return fn()
        except Exception as exc:
            if attempt < max_retries and _is_retryable_gemini_error(exc):
                delay = _parse_retry_delay_seconds(exc, attempt)
                err_short = _sanitize_error(exc, api_key)[:140]
                print(
                    f"[GEMINI RETRY {attempt + 1}/{max_retries}] {label} -> "
                    f"waiting {delay:.1f}s after {err_short}"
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
            "Choose the single best JobsGhar category from these 10 exact values: "
            + ", ".join(JOB_CATEGORIES)
            + "."
        ),
    )
    overview: str = Field(
        default="",
        description="2-3 clear English sentences summarizing the role from facts on the page only.",
    )
    responsibilities: list[str] = Field(
        default_factory=list,
        description="Concrete job responsibilities/duties stated on the page (light rephrasing, no '#' headings).",
    )
    requirements: list[str] = Field(
        default_factory=list,
        description="Concrete eligibility, education, experience, and skill requirements stated on the page.",
    )
    additional: list[str] = Field(
        default_factory=list,
        description="Additional factual details stated on the page (salary, benefits, vacancy count, working hours). Do NOT repeat deadline, location, or job type. Leave empty if not stated.",
    )
    about_company: str = Field(
        default="",
        description="Short factual company profile if stated on the page; empty string if not stated.",
    )
    how_to_apply: str = Field(
        default="",
        description="Application instructions from the page (documents, email/portal steps); empty if not stated.",
    )
    summary_np: str = Field(
        default="",
        description="Concise 2-sentence Nepali (Devanagari) summary.",
    )
    skills: list[str] = Field(
        default_factory=list,
        description="Explicit technical/domain skill keywords stated on the page.",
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
        description="Bid closing / submission deadline in YYYY-MM-DD (AD) if stated on the page; empty string if not stated.",
    )
    notice_number: str = Field(
        default="",
        description="Official IFB / NCB / ICB / Contract / Notice ID if stated on the page; empty string if not stated.",
    )
    overview: str = Field(
        default="",
        description="2-3 clear English sentences summarizing the tender notice from facts on the page only.",
    )
    scope_of_work: list[str] = Field(
        default_factory=list,
        description="Concrete scope of work / supply / service items stated in the notice.",
    )
    eligibility: list[str] = Field(
        default_factory=list,
        description="Concrete bidder eligibility requirements stated in the notice (registration, PAN/VAT, experience, bid security).",
    )
    submission_details: list[str] = Field(
        default_factory=list,
        description="Concrete submission instructions, IFB/NCB number, fees, or portal steps stated in the notice.",
    )
    about_company: str = Field(
        default="",
        description="Short factual procuring entity description if stated; empty string if not stated.",
    )
    how_to_apply: str = Field(
        default="",
        description="How to obtain bidding documents and submit bids; empty if not stated.",
    )
    summary_np: str = Field(
        default="",
        description="Concise 2-sentence Nepali (Devanagari) summary of the tender.",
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
    extracted_deadline_ad: str = ""
    extracted_notice_number: str = ""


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


def format_job_output(raw: JobAiExtraction, item: ScoutItem, deadline_ad: str = "") -> WriterSeoOutput:
    """Build exact fixed JobsGhar job description and requirements in Python with '##' subheadings."""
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

    eff_title = resolved_title or item.title
    eff_company = resolved_company or item.organization
    eff_category = resolved_category or item.category

    overview = _strip_hash_headings(" ".join((raw.overview or "").split()))
    responsibilities = _clean_items(raw.responsibilities, limit=15)
    requirements = _clean_items(raw.requirements, limit=15)
    additional = [
        a for a in _clean_items(raw.additional, limit=10) if not _REDUNDANT_ADDITIONAL_RE.match(a)
    ]

    parts: list[str] = []
    if overview:
        parts.append(overview)
    if responsibilities:
        parts.append("## Key Responsibilities\n" + "\n".join(f"- {r}" for r in responsibilities))
    if additional:
        parts.append("## Additional Information\n" + "\n".join(f"- {a}" for a in additional))

    summary_en = "\n\n".join(parts).strip()[:4800]
    requirements_text = "\n".join(f"- {r}" for r in requirements)[:4800]
    about_company = _strip_hash_headings(raw.about_company or "")[:2800]
    how_to_apply = _strip_hash_headings(raw.how_to_apply or "")[:1450]
    if not how_to_apply:
        how_to_apply = (
            f"Apply at the original source ({item.source_name}): {item.source_url}"
        )[:1450]

    dict_skills = extract_dictionary_skills(f"{eff_title}\n{summary_en}\n{requirements_text}")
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

    return WriterSeoOutput(
        summary_en=summary_en,
        summary_np=(raw.summary_np or "").strip()[:4000],
        requirements=requirements,
        requirements_text=requirements_text,
        skills=skills,
        about_company=about_company,
        how_to_apply=how_to_apply,
        seo_title=seo_title,
        meta_description=meta_desc,
        slug=slug,
        keywords=keywords,
        social_caption_fb="",
        social_caption_tg="",
        overview=overview,
        responsibilities=responsibilities,
        extracted_title=resolved_title,
        extracted_company=resolved_company,
        extracted_category=resolved_category,
    )


def format_tender_output(raw: TenderAiExtraction, item: ScoutItem, deadline_ad: str = "") -> WriterSeoOutput:
    """Build exact fixed JobsGhar tender description and eligibility in Python with '##' subheadings."""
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
    resolved_dl = ai_dl if re.fullmatch(r"\d{4}-\d{2}-\d{2}", ai_dl) else ""

    ai_notice = " ".join((raw.notice_number or "").split()).strip()[:80]
    resolved_notice = ai_notice if (ai_notice and appears_in_page_text(ai_notice, source_blob)) else ""

    eff_title = resolved_title or item.title
    eff_entity = resolved_entity or item.organization
    eff_dl = deadline_ad or resolved_dl

    overview = _strip_hash_headings(" ".join((raw.overview or "").split()))
    scope = _clean_items(raw.scope_of_work, limit=15)
    eligibility = _clean_items(raw.eligibility, limit=15)
    submission = _clean_items(raw.submission_details, limit=10)

    parts: list[str] = []
    if overview:
        parts.append(overview)
    if scope:
        parts.append("## Scope of Work\n" + "\n".join(f"- {s}" for s in scope))
    if submission:
        parts.append("## Submission Details\n" + "\n".join(f"- {d}" for d in submission))

    summary_en = "\n\n".join(parts).strip()[:4800]
    requirements_text = "\n".join(f"- {e}" for e in eligibility)[:4800]
    about_company = _strip_hash_headings(raw.about_company or "")[:2800]
    how_to_apply = _strip_hash_headings(raw.how_to_apply or "")[:1450]
    if not how_to_apply:
        how_to_apply = (
            f"Download bidding documents and submit bids at the original source ({item.source_name}): {item.source_url}"
        )[:1450]

    dl_text = f" Closing: {eff_dl}." if eff_dl else ""
    seo_title = (raw.seo_title.strip() or f"{eff_title[:46].strip()} | JobsGhar")[:60]
    meta_desc = (
        raw.meta_description.strip()
        or f"{eff_entity} — {eff_title} ({item.location}).{dl_text} Tender notice on JobsGhar."
    )[:155]
    slug = slugify(raw.slug or f"{eff_entity}-{eff_title}", 72)
    keywords = list(
        dict.fromkeys(_clean_items(raw.keywords, limit=8) + [item.category, f"{item.location} Nepal", "Nepal Tender"])
    )[:12]

    return WriterSeoOutput(
        summary_en=summary_en,
        summary_np=(raw.summary_np or "").strip()[:4000],
        requirements=eligibility,
        requirements_text=requirements_text,
        skills=[],
        about_company=about_company,
        how_to_apply=how_to_apply,
        seo_title=seo_title,
        meta_description=meta_desc,
        slug=slug,
        keywords=keywords,
        social_caption_fb="",
        social_caption_tg="",
        overview=overview,
        responsibilities=scope,
        extracted_title=resolved_title,
        extracted_company=resolved_entity,
        extracted_deadline_ad=resolved_dl,
        extracted_notice_number=resolved_notice,
    )


def format_blog_output(raw: BlogAiExtraction, item: ScoutItem) -> WriterSeoOutput:
    """Build blog output preserving ## and ### markdown headings (supported on the blog page)."""
    body = (raw.body_markdown or "").strip()[:14500]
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


def generate_writer_seo(
    item: ScoutItem,
    deadline_ad: str,
) -> tuple[Optional[WriterSeoOutput], Optional[str]]:
    """
    Extract structured fields with Gemini (default: gemini-3.5-flash-lite) and build fixed
    JobsGhar text in Python.
    - Enforces >= 5s spacing between Gemini calls and retries up to 3x on HTTP 429 / 503.
    - NEVER falls back to raw portal text or short stub blogs. If GEMINI_API_KEY is missing
      or Gemini fails after retries, prints the full error (never the key) and returns
      (None, reason) so the pipeline skips the item cleanly.
    """
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model_name = os.getenv("GEMINI_TEXT_MODEL", DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL

    if not api_key:
        reason = "Skipped: GEMINI_API_KEY is not set"
        print(f"[GEMINI SKIP] {item.type.upper()} '{item.title[:60]}' -> {reason}")
        return None, reason

    try:
        from google import genai  # type: ignore
        from google.genai import types  # type: ignore

        client = genai.Client(api_key=api_key)

        if item.type == "blog":
            prompt = (
                "You are JobsGhar's editorial writer drafting an original, actionable career, "
                "Lok Sewa, or e-GP guide for Nepal.\n"
                "Use ## and ### markdown headings and '- ' bullets in body_markdown. "
                "Write in clear English only (no Nepali mixed into body_markdown).\n\n"
                f"Topic: {item.title}\n"
                f"Category: {item.category}\n"
                f"Context:\n{item.raw_text[:5000]}\n"
            )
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
                label=f"BLOG '{item.title[:48]}'",
                api_key=api_key,
            )
            parsed = BlogAiExtraction.model_validate_json(resp.text)
            return format_blog_output(parsed, item), None

        no_deadline_rule = (
            "6. No deadline is stated on the page: do NOT mention any deadline, closing date, or expiry date anywhere in your output.\n"
            if not deadline_ad
            else ""
        )

        if item.type == "tender":
            prompt = (
                "You are JobsGhar's newsroom editor extracting structured facts from a Nepal tender notice.\n"
                "STRICT RULES:\n"
                "1. Use ONLY facts present on the source page. Leave any field empty if not stated.\n"
                "2. Extract the exact `tender_title` (project/procurement title), `procuring_entity` (municipality, "
                "ministry, office, or organization inviting bids), `closing_date_ad` (YYYY-MM-DD if stated), and "
                "`notice_number` (IFB/NCB/ICB/Contract ID if stated) verbatim from the page text. "
                "NEVER use 'Nepal e-GP', 'Public Procurement', or 'PPMO' unless PPMO itself is the procuring entity.\n"
                "3. Ignore menus, adverts, related jobs, login/sign up links, share buttons, and cookie notices.\n"
                "4. Preserve all factual details (scope, eligibility, IFB/NCB numbers, fees, submission steps) "
                "using light word/sentence rephrasing so text is original and copyright-safe.\n"
                "5. NEVER include '#' or '###' markdown headings in any field.\n"
                "6. Write English fields in English only.\n"
                f"{no_deadline_rule}\n"
                f"Candidate Title: {item.title or 'Not stated'}\n"
                f"Candidate Procuring Entity: {item.organization or 'Not stated'}\n"
                f"Location: {item.location}\n"
                f"Notice/IFB #: {item.notice_number or 'Not stated'} | Budget: {item.estimated_budget or 'Not stated'}\n"
                f"Deadline (AD): {deadline_ad or 'Not stated'} | Deadline (BS): {(item.deadline_bs if deadline_ad else None) or 'Not stated'}\n"
                f"Source: {item.source_name} ({item.source_url})\n\n"
                f"Extracted source page text:\n{item.raw_text[:7000]}\n"
            )
            resp = call_gemini_with_rate_limit(
                lambda: client.models.generate_content(
                    model=model_name,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        response_schema=TenderAiExtraction,
                        temperature=0.2,
                    ),
                ),
                label=f"TENDER '{item.title[:48]}'",
                api_key=api_key,
            )
            parsed = TenderAiExtraction.model_validate_json(resp.text)
            return format_tender_output(parsed, item, deadline_ad=deadline_ad), None

        # Job extraction
        dict_skills = extract_dictionary_skills(f"{item.title}\n{item.raw_text}")
        allowed_cats = ", ".join(JOB_CATEGORIES)
        prompt = (
            "You are JobsGhar's newsroom editor extracting structured facts from a Nepal job posting.\n"
            "STRICT RULES:\n"
            "1. Use ONLY facts present on the source page. Leave any field empty if not stated.\n"
            "2. Extract the exact `job_title` and `company_name` ONLY if they appear verbatim in the page text. "
            "Never put the company name as `job_title`, never put the job portal name (JobsNepal, KantipurJob, MeroJob, etc.), "
            "LinkedIn/Facebook links, or 'Detail' as `company_name`.\n"
            f"3. Choose `category` as EXACTLY one of: {allowed_cats}.\n"
            "4. Ignore menus, adverts, related jobs, login/sign up links, share buttons, and cookie notices.\n"
            "5. Preserve ALL factual details (responsibilities, technical skills, tools, qualifications, "
            "experience years, vacancy count, salary/benefits if stated, application steps) using light "
            "word/sentence rephrasing so text is original and copyright-safe.\n"
            "6. NEVER include '#' or '###' markdown headings in any field.\n"
            "7. Put duties in `responsibilities` and eligibility/education/experience/skills in `requirements` "
            "(do NOT repeat requirements inside overview or responsibilities).\n"
            "8. Do NOT repeat deadline, location, or job type (Full-time/Part-time/Contract) inside `additional`.\n"
            "9. Write English fields in English only.\n"
            + (
                "10. No deadline is stated on the page: do NOT mention any deadline, closing date, or expiry date anywhere in your output.\n"
                if not deadline_ad
                else ""
            )
            + "\n"
            f"Candidate Title: {item.title}\n"
            f"Candidate Company: {item.organization or 'Not stated'}\n"
            f"Location: {item.location}\n"
            f"Employment Type: {item.job_type} | Experience: {item.experience_level}\n"
            f"Education: {item.education or 'Not stated'} | Vacancy Count: {item.vacancy_count or 'Not stated'}\n"
            f"Salary: {item.salary or 'Not stated'}\n"
            f"Deadline (AD): {deadline_ad or 'Not stated'} | Deadline (BS): {(item.deadline_bs if deadline_ad else None) or 'Not stated'}\n"
            f"Detected skills: {', '.join(dict_skills) if dict_skills else 'None'}\n"
            f"Source: {item.source_name} ({item.source_url})\n\n"
            f"Extracted source page text:\n{item.raw_text[:7000]}\n"
        )
        resp = call_gemini_with_rate_limit(
            lambda: client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=JobAiExtraction,
                    temperature=0.2,
                ),
            ),
            label=f"JOB '{item.title[:48]}'",
            api_key=api_key,
        )
        parsed = JobAiExtraction.model_validate_json(resp.text)
        return format_job_output(parsed, item, deadline_ad=deadline_ad), None
    except Exception as exc:
        err_detail = _sanitize_error(exc, api_key)
        print(f"[GEMINI ERROR] model={model_name} | {item.type.upper()} '{item.title[:60]}' -> {err_detail}")
        return None, f"Skipped: Gemini call failed ({err_detail})"

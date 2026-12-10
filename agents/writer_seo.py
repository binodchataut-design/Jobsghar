"""Writer & SEO agent: fixed JobsGhar formatting built in Python from structured Gemini extraction."""

from __future__ import annotations

import os
import re
from typing import Optional
from pydantic import BaseModel, Field

from config import ScoutItem, extract_dictionary_skills, slugify

DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"


class JobAiExtraction(BaseModel):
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
        description="Additional factual details stated on the page (salary, benefits, vacancy count, working hours). Leave empty if not stated.",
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
        description="Concrete submission instructions, IFB/NCB number, fees, dates, or portal steps stated in the notice.",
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
    # In-memory structured metadata for quality-gate checks (not written as extra Firestore fields)
    overview: str = ""
    responsibilities: list[str] = Field(default_factory=list)


_LEADING_HASH_RE = re.compile(r"^\s*#+\s*", re.M)
_LEADING_BULLET_RE = re.compile(r"^\s*(?:[-•*]|\d+[.)])\s+")


def _strip_hash_headings(text: str) -> str:
    """Remove any '#' markdown headings from job/tender text (rendered literally on job/tender pages)."""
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


def format_job_output(raw: JobAiExtraction, item: ScoutItem, deadline_ad: str = "") -> WriterSeoOutput:
    """Build exact fixed JobsGhar job description and requirements in Python (no '#' headings)."""
    overview = _strip_hash_headings(" ".join((raw.overview or "").split()))
    responsibilities = _clean_items(raw.responsibilities, limit=15)
    requirements = _clean_items(raw.requirements, limit=15)
    additional = _clean_items(raw.additional, limit=10)

    parts: list[str] = []
    if overview:
        parts.append(overview)
    if responsibilities:
        parts.append("Key Responsibilities\n" + "\n".join(f"- {r}" for r in responsibilities))
    if additional:
        parts.append("Additional Information\n" + "\n".join(f"- {a}" for a in additional))

    summary_en = "\n\n".join(parts).strip()[:4800]
    requirements_text = "\n".join(f"- {r}" for r in requirements)[:4800]
    about_company = _strip_hash_headings(raw.about_company or "")[:2800]
    how_to_apply = _strip_hash_headings(raw.how_to_apply or "")[:1450]
    if not how_to_apply:
        how_to_apply = (
            f"Apply at the original source ({item.source_name}): {item.source_url}"
        )[:1450]

    dict_skills = extract_dictionary_skills(f"{item.title}\n{summary_en}\n{requirements_text}")
    skills = list(dict.fromkeys(_clean_items(raw.skills, limit=12) + dict_skills))[:15]
    dl_text = f" Deadline: {deadline_ad}." if deadline_ad else ""
    seo_title = (raw.seo_title.strip() or f"{item.title[:46].strip()} | JobsGhar")[:60]
    meta_desc = (
        raw.meta_description.strip()
        or f"{item.organization} — {item.title} ({item.location}).{dl_text} Verified details on JobsGhar."
    )[:155]
    slug = slugify(raw.slug or f"{item.organization}-{item.title}", 72)
    keywords = list(
        dict.fromkeys(_clean_items(raw.keywords, limit=8) + skills[:4] + [item.category, f"{item.location} Nepal"])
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
    )


def format_tender_output(raw: TenderAiExtraction, item: ScoutItem, deadline_ad: str = "") -> WriterSeoOutput:
    """Build exact fixed JobsGhar tender description and eligibility in Python (no '#' headings)."""
    overview = _strip_hash_headings(" ".join((raw.overview or "").split()))
    scope = _clean_items(raw.scope_of_work, limit=15)
    eligibility = _clean_items(raw.eligibility, limit=15)
    submission = _clean_items(raw.submission_details, limit=10)

    parts: list[str] = []
    if overview:
        parts.append(overview)
    if scope:
        parts.append("Scope of Work\n" + "\n".join(f"- {s}" for s in scope))
    if submission:
        parts.append("Submission Details\n" + "\n".join(f"- {d}" for d in submission))

    summary_en = "\n\n".join(parts).strip()[:4800]
    requirements_text = "\n".join(f"- {e}" for e in eligibility)[:4800]
    about_company = _strip_hash_headings(raw.about_company or "")[:2800]
    how_to_apply = _strip_hash_headings(raw.how_to_apply or "")[:1450]
    if not how_to_apply:
        how_to_apply = (
            f"Download bidding documents and submit bids at the original source ({item.source_name}): {item.source_url}"
        )[:1450]

    dl_text = f" Closing: {deadline_ad}." if deadline_ad else ""
    seo_title = (raw.seo_title.strip() or f"{item.title[:46].strip()} | JobsGhar")[:60]
    meta_desc = (
        raw.meta_description.strip()
        or f"{item.organization} — {item.title} ({item.location}).{dl_text} Tender notice on JobsGhar."
    )[:155]
    slug = slugify(raw.slug or f"{item.organization}-{item.title}", 72)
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


def _blog_fallback(item: ScoutItem) -> WriterSeoOutput:
    """Editorial fallback for blogs only when GEMINI_API_KEY is unset (never used for jobs/tenders)."""
    body = (
        f"## Overview\n\n{item.title} — a practical step-by-step guide tailored for job seekers "
        f"and professionals in Nepal.\n\n### Practical Steps\n\n"
        f"- Follow official notice instructions and formatting rules carefully\n"
        f"- Keep your CV clean, ATS-readable, and tailored to the vacancy keywords\n"
        f"- Double-check dates (BS/AD), contact details, and required documents before applying"
    )
    return WriterSeoOutput(
        summary_en=body,
        summary_np="",
        requirements=[],
        requirements_text="",
        skills=[],
        about_company="",
        how_to_apply="Explore free ATS-ready templates at https://jobsghar.com/resume-builder",
        seo_title=f"{item.title[:46].strip()} | JobsGhar"[:60],
        meta_description=f"{item.title} — practical Nepal career guide on JobsGhar."[:155],
        slug=slugify(item.title, 72),
        keywords=list(dict.fromkeys((item.keywords_hint or []) + [item.category, "Nepal", "JobsGhar"]))[:10],
        social_caption_fb="",
        social_caption_tg="",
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
    - For jobs & tenders: NEVER falls back to raw portal text. If GEMINI_API_KEY is missing
      or Gemini fails, prints the full error (never the key) and returns (None, reason) so
      the pipeline skips the item cleanly.
    - For blogs: keeps ## / ### markdown headings; falls back to editorial template if key unset.
    """
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model_name = os.getenv("GEMINI_TEXT_MODEL", DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL

    if not api_key:
        if item.type == "blog":
            return (
                _blog_fallback(item),
                "GEMINI_API_KEY not set; generated deterministic editorial blog draft",
            )
        reason = "Skipped: GEMINI_API_KEY is not set (raw portal text is never published)"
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
            resp = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=BlogAiExtraction,
                    temperature=0.3,
                ),
            )
            parsed = BlogAiExtraction.model_validate_json(resp.text)
            return format_blog_output(parsed, item), None

        if item.type == "tender":
            prompt = (
                "You are JobsGhar's newsroom editor extracting structured facts from a Nepal tender notice.\n"
                "STRICT RULES:\n"
                "1. Use ONLY facts present on the source page. Leave any field empty if not stated.\n"
                "2. Ignore menus, adverts, related jobs, login/sign up links, share buttons, and cookie notices.\n"
                "3. Preserve all factual details (scope, eligibility, IFB/NCB numbers, fees, dates, submission steps) "
                "using light word/sentence rephrasing so text is original and copyright-safe.\n"
                "4. NEVER include '#' or '###' markdown headings in any field.\n"
                "5. Write English fields in English only.\n\n"
                f"Title: {item.title}\n"
                f"Organization: {item.organization}\n"
                f"Location: {item.location}\n"
                f"Notice/IFB #: {item.notice_number or 'Not stated'} | Budget: {item.estimated_budget or 'Not stated'}\n"
                f"Deadline (AD): {deadline_ad or 'Not stated'} | Deadline (BS): {item.deadline_bs or 'Not stated'}\n"
                f"Source: {item.source_name} ({item.source_url})\n\n"
                f"Extracted source page text:\n{item.raw_text[:7000]}\n"
            )
            resp = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=TenderAiExtraction,
                    temperature=0.2,
                ),
            )
            parsed = TenderAiExtraction.model_validate_json(resp.text)
            return format_tender_output(parsed, item, deadline_ad=deadline_ad), None

        # Job extraction
        dict_skills = extract_dictionary_skills(f"{item.title}\n{item.raw_text}")
        prompt = (
            "You are JobsGhar's newsroom editor extracting structured facts from a Nepal job posting.\n"
            "STRICT RULES:\n"
            "1. Use ONLY facts present on the source page. Leave any field empty if not stated.\n"
            "2. Ignore menus, adverts, related jobs, login/sign up links, share buttons, and cookie notices.\n"
            "3. Preserve ALL factual details (responsibilities, technical skills, tools, qualifications, "
            "experience years, vacancy count, salary/benefits if stated, application steps) using light "
            "word/sentence rephrasing so text is original and copyright-safe.\n"
            "4. NEVER include '#' or '###' markdown headings in any field.\n"
            "5. Put duties in `responsibilities` and eligibility/education/experience/skills in `requirements` "
            "(do NOT repeat requirements inside overview or responsibilities).\n"
            "6. Write English fields in English only.\n\n"
            f"Title: {item.title}\n"
            f"Company: {item.organization}\n"
            f"Location: {item.location}\n"
            f"Category: {item.category}\n"
            f"Employment Type: {item.job_type} | Experience: {item.experience_level}\n"
            f"Education: {item.education or 'Not stated'} | Vacancy Count: {item.vacancy_count or 'Not stated'}\n"
            f"Salary: {item.salary or 'Not stated'}\n"
            f"Deadline (AD): {deadline_ad or 'Not stated'} | Deadline (BS): {item.deadline_bs or 'Not stated'}\n"
            f"Detected skills: {', '.join(dict_skills) if dict_skills else 'None'}\n"
            f"Source: {item.source_name} ({item.source_url})\n\n"
            f"Extracted source page text:\n{item.raw_text[:7000]}\n"
        )
        resp = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=JobAiExtraction,
                temperature=0.2,
            ),
        )
        parsed = JobAiExtraction.model_validate_json(resp.text)
        return format_job_output(parsed, item, deadline_ad=deadline_ad), None
    except Exception as exc:
        err_detail = _sanitize_error(exc, api_key)
        print(f"[GEMINI ERROR] model={model_name} | {item.type.upper()} '{item.title[:60]}' -> {err_detail}")
        if item.type == "blog":
            return _blog_fallback(item), f"Gemini blog error ({type(exc).__name__}); used editorial fallback"
        return None, f"Skipped: Gemini call failed ({err_detail})"

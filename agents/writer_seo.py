"""Writer & SEO agent: deep factual structuring aligned with firestore.rules limits."""

from __future__ import annotations

import os
from pydantic import BaseModel, Field

from config import ScoutItem, slugify


class WriterSeoOutput(BaseModel):
    summary_en: str = Field(
        description=(
            "Original, copyright-safe, richly structured English Role Overview & Key Responsibilities "
            "(or full blog body). Use clear markdown headings/bullets; max 4,800 chars for jobs/tenders."
        )
    )
    summary_np: str = Field(
        description="Concise, natural Nepali (Devanagari) summary (2-3 clear sentences)."
    )
    requirements: list[str] = Field(
        description="4 to 10 concise factual eligibility/qualification/skill bullets."
    )
    requirements_text: str = Field(
        description=(
            "Complete formatted Qualifications, Education, Experience & Skills section "
            "(clear bullets/headings, max 4,800 chars)."
        )
    )
    about_company: str = Field(
        description="Concise factual Organization Profile / About Employer (max 2,800 chars)."
    )
    how_to_apply: str = Field(
        description=(
            "Complete application instructions (required documents, portal/email steps, and "
            "'Apply at Original Source' attribution; max 1,450 chars)."
        )
    )
    seo_title: str = Field(
        description="SEO title <= 60 characters ending with '| JobsGhar' when space permits."
    )
    meta_description: str = Field(
        description="SEO meta description <= 155 characters, helpful and factual."
    )
    slug: str = Field(description="Lowercase URL slug using a-z, 0-9, and hyphens only.")
    keywords: list[str] = Field(description="4 to 6 relevant Nepal job/tender/career SEO keywords.")
    social_caption_fb: str = Field(
        description="Engaging Facebook post caption for Nepal audience with deadline & jobsghar.com CTA."
    )
    social_caption_tg: str = Field(
        description="Short, scannable Telegram channel alert (3-4 lines max) with jobsghar.com link."
    )


def _deterministic_fallback(item: ScoutItem, deadline_ad: str) -> WriterSeoOutput:
    """Rich fallback when GEMINI_API_KEY is unset (e.g., local --dry-run testing)."""
    dl_text = f" Deadline: {deadline_ad}." if deadline_ad else ""
    if item.type == "blog":
        summary_en = (
            f"### Overview\n{item.title} — a practical step-by-step guide tailored for job seekers "
            f"and professionals in Nepal.\n\n### Practical Steps\n"
            f"- Follow official notice instructions and formatting rules carefully\n"
            f"- Keep your CV clean, ATS-readable, and tailored to the vacancy keywords\n"
            f"- Double-check dates (BS/AD), contact details, and required documents before applying"
        )
        summary_np = f"{item.title} सम्बन्धी नेपालका उम्मेदवारहरूका लागि व्यावहारिक र स्पष्ट मार्गदर्शन।"
        reqs = [
            "Clear step-by-step checklist tailored for Nepal applicants",
            "Official portal, deadline, and document verification tips",
            "Common application mistakes to avoid",
        ]
        req_text = "\n".join(f"- {r}" for r in reqs)
        about = "JobsGhar Editorial publishes practical career, Lok Sewa, and e-GP guides for Nepal."
        how = "Explore free ATS-ready templates at https://jobsghar.com/resume-builder"
    elif item.type == "tender":
        summary_en = (
            f"### Scope & Notice Summary\n{item.organization} has invited sealed bids for "
            f"**{item.title}** ({item.location}).{dl_text}\n\n"
            f"{item.raw_text[:2800]}"
        )[:4800]
        summary_np = (
            f"{item.organization} ले {item.location} का लागि '{item.title}' सम्बन्धी बोलपत्र सूचना प्रकाशित गरेको छ।"
        )
        reqs = [
            "Valid firm/company registration, PAN/VAT, and latest tax clearance certificate",
            "Relevant technical and financial experience as stated in the bidding document",
            f"Electronic/sealed bid submission via {item.source_name} before {deadline_ad or 'closing date'}",
        ]
        req_text = "### Eligibility Requirements\n" + "\n".join(f"- {r}" for r in reqs)
        about = f"{item.organization} — procuring entity issuing official public tender notices in Nepal."
        how = (
            f"Download complete bidding documents and submit bids at the original source "
            f"({item.source_name}): {item.source_url}"
        )[:1450]
    else:
        summary_en = (
            f"### Role Overview\n{item.organization} is hiring for **{item.title}** in "
            f"{item.location} ({item.job_type}).{dl_text}\n\n### Details & Responsibilities\n"
            f"{item.raw_text[:3400]}"
        )[:4800]
        summary_np = (
            f"{item.organization} ले {item.location} का लागि '{item.title}' पदमा योग्य उम्मेदवारबाट दरखास्त आह्वान गरेको छ।"
        )
        reqs = [
            "Relevant academic degree or qualification from a recognized institution",
            f"Experience level: {item.experience_level}",
            "Strong communication and domain skills matching the official vacancy notice",
            f"Submit application via {item.source_name} before {deadline_ad or 'closing date'}",
        ]
        req_text = "### Qualifications & Experience\n" + "\n".join(f"- {r}" for r in reqs)
        about = (
            item.about_org_raw
            or f"{item.organization} is recruiting qualified professionals in Nepal."
        )[:2800]
        how = (
            f"Review full notice and apply at the original source ({item.source_name}): "
            f"{item.source_url}"
        )[:1450]

    seo_title = f"{item.title[:46].strip()} | JobsGhar"[:60]
    meta_desc = (
        f"{item.organization} — {item.title} ({item.location}).{dl_text} Verified details on JobsGhar."
    )[:155]

    return WriterSeoOutput(
        summary_en=summary_en,
        summary_np=summary_np,
        requirements=reqs,
        requirements_text=req_text[:4800],
        about_company=about[:2800],
        how_to_apply=how[:1450],
        seo_title=seo_title,
        meta_description=meta_desc,
        slug=slugify(f"{item.organization}-{item.title}", 72),
        keywords=item.keywords_hint or [item.category, f"{item.location} Nepal", "JobsGhar"],
        social_caption_fb=(
            f"{'Tender Notice' if item.type == 'tender' else 'Hiring in Nepal' if item.type == 'job' else 'Career Guide'}: "
            f"{item.title} — {item.organization} ({item.location}).{dl_text}\n"
            f"Full details & official apply link on jobsghar.com #JobsGhar #Nepal"
        ),
        social_caption_tg=(
            f"{item.title} — {item.organization} ({item.location})\n"
            f"{f'Deadline: {deadline_ad}' if deadline_ad else 'Career Guide'}\n"
            f"Details: jobsghar.com"
        ),
    )


def generate_writer_seo(
    item: ScoutItem,
    deadline_ad: str,
) -> tuple[WriterSeoOutput, str | None]:
    """
    Generate richly structured, copyright-safe EN/NP summaries, full requirementsText,
    aboutCompany, SEO metadata, and social captions using google-genai Structured Outputs.
    """
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model_name = os.getenv("GEMINI_TEXT_MODEL", "gemini-2.5-flash")

    if not api_key:
        return (
            _deterministic_fallback(item, deadline_ad),
            "GEMINI_API_KEY not set; generated deterministic draft copy (review before publishing)",
        )

    try:
        from google import genai  # type: ignore
        from google.genai import types  # type: ignore

        client = genai.Client(api_key=api_key)
        mode_instruction = (
            "You are JobsGhar's editorial writer drafting an original, actionable career/Lok Sewa/CV guide for Nepal."
            if item.type == "blog"
            else "You are JobsGhar's newsroom editor structuring a Nepal job or tender notice. "
            "Preserve 100% of factual details (responsibilities, eligibility, experience years, academic degrees, "
            "IFB/advertisement numbers, salary/benefits, deadlines) while rewriting narrative prose into clean, "
            "original JobsGhar formatting with clear markdown headings and bullets. NEVER copy paragraphs verbatim."
        )
        prompt = (
            f"{mode_instruction}\n\n"
            f"Content type: {item.type}\n"
            f"Title: {item.title}\n"
            f"Organization: {item.organization}\n"
            f"Location: {item.location}\n"
            f"Category: {item.category}\n"
            f"Job Type: {item.job_type} | Experience: {item.experience_level} | Salary: {item.salary or 'Not specified'}\n"
            f"Notice/IFB #: {item.notice_number or 'N/A'} | Budget: {item.estimated_budget or 'N/A'}\n"
            f"Deadline (AD): {deadline_ad or 'N/A'} | Deadline (BS): {item.deadline_bs or 'N/A'}\n"
            f"Source: {item.source_name} ({item.source_url})\n\n"
            f"Full extracted detail-page context:\n{item.raw_text[:6500]}\n\n"
            f"Strict field length limits (enforced by Firestore rules):\n"
            f"- summary_en <= 4800 chars (structured Role Overview & Key Responsibilities)\n"
            f"- requirements_text <= 4800 chars (complete Qualifications, Education, Experience & Skills)\n"
            f"- about_company <= 2800 chars\n"
            f"- how_to_apply <= 1450 chars (include required documents + 'Apply at Original Source' URL)\n"
            f"- seo_title <= 60 chars; meta_description <= 155 chars\n"
            f"- slug: lowercase a-z, 0-9, hyphens only\n"
            f"- summary_np: clear, natural Nepali (Devanagari)\n"
            f"- Never invent facts, salaries, or fees not present in the source."
        )

        resp = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=WriterSeoOutput,
                temperature=0.3,
            ),
        )
        parsed = WriterSeoOutput.model_validate_json(resp.text)
        parsed.summary_en = parsed.summary_en.strip()[:4800]
        parsed.requirements_text = parsed.requirements_text.strip()[:4800]
        parsed.about_company = parsed.about_company.strip()[:2800]
        parsed.how_to_apply = parsed.how_to_apply.strip()[:1450]
        parsed.seo_title = parsed.seo_title.strip()[:60]
        parsed.meta_description = parsed.meta_description.strip()[:155]
        parsed.slug = slugify(parsed.slug or parsed.seo_title, 72)
        return parsed, None
    except Exception as exc:
        return (
            _deterministic_fallback(item, deadline_ad),
            f"Gemini API fallback used ({exc.__class__.__name__}); review summary before publishing",
        )

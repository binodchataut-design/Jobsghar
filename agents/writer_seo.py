"""Writer & SEO agent: uses google-genai Structured Outputs for original EN/NP summaries & SEO metadata."""

from __future__ import annotations

import os
from pydantic import BaseModel, Field

from config import ScoutItem, slugify


class WriterSeoOutput(BaseModel):
    summary_en: str = Field(
        description="Original, copyright-safe English summary (2-4 clear sentences; never verbatim copied prose)."
    )
    summary_np: str = Field(
        description="Concise natural Nepali (Devanagari) summary (1-2 sentences)."
    )
    requirements: list[str] = Field(
        description="3 to 6 concise eligibility/requirement bullets (or key guide highlights for blogs)."
    )
    how_to_apply: str = Field(
        description="Clear 1-2 sentence instruction directing candidates to apply at the official source."
    )
    seo_title: str = Field(
        description="SEO page title, max 60 characters, ending with '| JobsGhar' when space permits."
    )
    meta_description: str = Field(
        description="SEO meta description, max 155 characters, helpful and click-worthy without stuffing."
    )
    slug: str = Field(description="Clean lowercase URL slug using a-z, 0-9, and hyphens only.")
    keywords: list[str] = Field(description="3 to 6 relevant Nepal job/tender/career SEO keywords.")
    social_caption_fb: str = Field(
        description="Engaging Facebook post caption for Nepal audience with deadline & jobsghar.com CTA."
    )
    social_caption_tg: str = Field(
        description="Short, scannable Telegram channel alert (3-4 lines max) with jobsghar.com link."
    )


def _deterministic_fallback(item: ScoutItem, deadline_ad: str) -> WriterSeoOutput:
    """Clean fallback when GEMINI_API_KEY is unset (e.g. local --dry-run testing)."""
    dl_text = f" Deadline: {deadline_ad}." if deadline_ad else ""
    if item.type == "blog":
        summary_en = (
            f"A practical Nepal career guide covering {item.title}. "
            f"Includes step-by-step preparation advice, formatting tips, and common mistakes to avoid."
        )
        summary_np = f"{item.title} सम्बन्धी नेपालका उम्मेदवारहरूका लागि व्यावहारिक मार्गदर्शन।"
        reqs = [
            "Clear step-by-step checklist tailored for Nepal applicants",
            "Official portal and formatting reminders",
            "Common mistakes to avoid before submission",
        ]
        how = "Read the full guide and try our free Resume Builder at jobsghar.com/resume-builder."
    elif item.type == "tender":
        summary_en = (
            f"{item.organization} has published a tender notice for {item.title} in {item.location}."
            f"{dl_text} Interested eligible bidders should review the official notice documents and "
            f"submit bids strictly via the official portal."
        )
        summary_np = (
            f"{item.organization} ले {item.location} का लागि '{item.title}' सम्बन्धी बोलपत्र सूचना प्रकाशित गरेको छ।"
        )
        reqs = [
            "Valid firm registration, PAN/VAT, and latest tax clearance certificate",
            "Relevant experience as stated in the official bidding document",
            f"Submit bids via official source ({item.source_name}) before closing date",
        ]
        how = f"Review the complete tender document and submit bids at {item.source_name}: {item.source_url}"
    else:
        summary_en = (
            f"{item.organization} is hiring for {item.title} based in {item.location}."
            f"{dl_text} Qualified candidates in Nepal are invited to review the official vacancy "
            f"notice and apply directly through the official source."
        )
        summary_np = (
            f"{item.organization} ले {item.location} का लागि '{item.title}' पदमा दरखास्त आह्वान गरेको छ।"
        )
        reqs = [
            "Relevant academic qualification from a recognized institution",
            "Prior experience or skills relevant to the role",
            "Apply directly via the official vacancy notice link",
        ]
        how = f"Apply directly at the official source ({item.source_name}): {item.source_url}"

    seo_title = f"{item.title[:46].strip()} | JobsGhar"[:60]
    meta_desc = f"{item.organization} — {item.title} ({item.location}).{dl_text} Verified details on JobsGhar."[:155]
    return WriterSeoOutput(
        summary_en=summary_en,
        summary_np=summary_np,
        requirements=reqs,
        how_to_apply=how,
        seo_title=seo_title,
        meta_description=meta_desc,
        slug=slugify(f"{item.organization}-{item.title}", 72),
        keywords=item.keywords_hint or [item.category, f"{item.location} Nepal", "JobsGhar"],
        social_caption_fb=(
            f"{'Tender Notice' if item.type == 'tender' else 'Hiring in Nepal' if item.type == 'job' else 'Career Guide'}: "
            f"{item.title} — {item.organization} ({item.location}).{dl_text}\n"
            f"Verified details & official apply link on jobsghar.com #JobsGhar #Nepal"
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
    Generate original copyright-safe EN/NP summaries, SEO metadata, and social captions
    using google-genai Structured Outputs (Pydantic JSON schema).
    Returns (WriterSeoOutput, optional_note).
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
            "You are JobsGhar's editorial writer drafting an original career/Lok Sewa/CV guide outline for Nepal."
            if item.type == "blog"
            else "You are JobsGhar's newsroom editor summarizing a Nepal job or tender notice. "
            "NEVER copy source prose verbatim; write a crisp, original, factual summary."
        )
        prompt = (
            f"{mode_instruction}\n\n"
            f"Content type: {item.type}\n"
            f"Title: {item.title}\n"
            f"Organization: {item.organization}\n"
            f"Location: {item.location}\n"
            f"Category: {item.category}\n"
            f"Deadline (AD): {deadline_ad or 'N/A'}\n"
            f"Source: {item.source_name} ({item.source_url})\n"
            f"Raw context:\n{item.raw_text[:2000]}\n\n"
            f"Strict constraints:\n"
            f"- seo_title MUST be <= 60 characters.\n"
            f"- meta_description MUST be <= 155 characters.\n"
            f"- slug MUST be lowercase a-z, 0-9, and hyphens only.\n"
            f"- summary_np MUST be clear, natural Nepali (Devanagari).\n"
            f"- Never invent salary, fees, or fake requirements."
        )

        resp = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=WriterSeoOutput,
                temperature=0.35,
            ),
        )
        parsed = WriterSeoOutput.model_validate_json(resp.text)
        # Enforce hard length limits
        parsed.seo_title = parsed.seo_title.strip()[:60]
        parsed.meta_description = parsed.meta_description.strip()[:155]
        parsed.slug = slugify(parsed.slug or parsed.seo_title, 72)
        return parsed, None
    except Exception as exc:
        return (
            _deterministic_fallback(item, deadline_ad),
            f"Gemini API fallback used ({exc.__class__.__name__}); review summary before publishing",
        )

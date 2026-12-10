"""Writer & SEO agent: copyright-safe light paraphrasing preserving 100% of original details in JobsGhar's exact schema."""

from __future__ import annotations

import os
import re
from pydantic import BaseModel, Field

from config import ScoutItem, extract_dictionary_skills, slugify


class WriterSeoOutput(BaseModel):
    summary_en: str = Field(
        description=(
            "Complete, copyright-safe English job/tender description (or full blog body) using JobsGhar's "
            "exact markdown headings: '### Overview', '### Key Responsibilities', "
            "'### Required Qualifications & Skills', and (when stated in source) '### Additional Information'. "
            "Preserve 100% of factual details with light word/sentence rephrasing only; never summarize away details. "
            "Max 4,800 chars for jobs/tenders."
        )
    )
    summary_np: str = Field(
        description="Clean, natural Nepali (Devanagari) summary of the posting (2-3 clear sentences)."
    )
    requirements: list[str] = Field(
        description=(
            "Clean list of concrete eligibility, education, experience, and technical skill bullets "
            "(matching JobRequirementsBlock.tsx; 4 to 15 bullets, never invented)."
        )
    )
    requirements_text: str = Field(
        description=(
            "Complete formatted Qualifications, Education, Experience & Skills checklist "
            "(one '- ' bullet per line matching JobRequirementsBlock.tsx, max 4,800 chars)."
        )
    )
    skills: list[str] = Field(
        default_factory=list,
        description=(
            "Explicit skill/tool tags extracted from the posting (aligned with JobsGhar's CV matcher "
            "dictionary, e.g. React, Tally, VAT, KYC, MS Excel, AutoCAD, MEAL, Nursing)."
        ),
    )
    about_company: str = Field(
        description="Factual Organization Profile / About Employer if stated in source (empty if not stated; max 2,800 chars)."
    )
    how_to_apply: str = Field(
        description=(
            "Complete application instructions (required documents, email/portal steps, and "
            "'Apply at Original Source' URL; max 1,450 chars)."
        )
    )
    seo_title: str = Field(
        description="SEO title <= 60 characters ending with '| JobsGhar' when space permits."
    )
    meta_description: str = Field(
        description="SEO meta description <= 155 characters, helpful and factual."
    )
    slug: str = Field(description="Lowercase URL slug using a-z, 0-9, and hyphens only.")
    keywords: list[str] = Field(description="4 to 8 relevant Nepal job/tender/career SEO keywords.")
    social_caption_fb: str = Field(
        description="Concise Facebook caption with deadline & jobsghar.com CTA."
    )
    social_caption_tg: str = Field(
        description="Short Telegram alert (3-4 lines max) with jobsghar.com link."
    )


def _extract_bullets_from_raw(raw_text: str, limit: int = 12) -> list[str]:
    """Pull existing bullet/requirement lines from extracted Markdown without inventing details."""
    bullets: list[str] = []
    for line in (raw_text or "").splitlines():
        s = line.strip()
        m = re.match(r"^(?:[-•*]|\d+[.)])\s+(.+)$", s)
        if m:
            txt = m.group(1).strip()
            if 12 <= len(txt) <= 260:
                bullets.append(txt)
                if len(bullets) >= limit:
                    break
    return list(dict.fromkeys(bullets))


def _deterministic_fallback(item: ScoutItem, deadline_ad: str) -> WriterSeoOutput:
    """Structured fallback when GEMINI_API_KEY is unset (preserves extracted text in JobsGhar headings)."""
    dl_text = f" Deadline: {deadline_ad}." if deadline_ad else ""
    dict_skills = extract_dictionary_skills(f"{item.title}\n{item.raw_text}")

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
        extracted_bullets = _extract_bullets_from_raw(item.raw_text, limit=10)
        summary_en = (
            f"### Overview\n{item.organization} has invited sealed bids for "
            f"**{item.title}** ({item.location}).{dl_text}\n\n"
            f"### Notice Details\n{item.raw_text[:3400]}"
        )[:4800]
        summary_np = (
            f"{item.organization} ले {item.location} का लागि '{item.title}' सम्बन्धी बोलपत्र सूचना प्रकाशित गरेको छ।"
        )
        reqs = extracted_bullets or [
            "Valid firm/company registration, PAN/VAT, and latest tax clearance certificate",
            f"Electronic/sealed bid submission via {item.source_name} before {deadline_ad or 'closing date'}",
        ]
        req_text = "\n".join(f"- {r}" for r in reqs)
        about = f"{item.organization} — procuring entity issuing official public tender notices in Nepal."
        how = (
            f"Download complete bidding documents and submit bids at the original source "
            f"({item.source_name}): {item.source_url}"
        )[:1450]
    else:
        extracted_bullets = _extract_bullets_from_raw(item.raw_text, limit=12)
        reqs = list(extracted_bullets)
        if item.education and not any(item.education.lower() in r.lower() for r in reqs):
            reqs.insert(0, f"Education: {item.education}")
        if item.experience_level and item.experience_level != "Not specified":
            if not any("experience" in r.lower() for r in reqs):
                reqs.append(f"Experience level: {item.experience_level}")
        if dict_skills:
            reqs.append(f"Key skills: {', '.join(dict_skills[:8])}")
        if not reqs:
            reqs = [f"Submit application via {item.source_name} before {deadline_ad or 'closing date'}"]

        extra_facts: list[str] = []
        if item.vacancy_count:
            extra_facts.append(f"- **Vacancy Count**: {item.vacancy_count}")
        if item.salary:
            extra_facts.append(f"- **Salary / Benefits**: {item.salary}")
        if item.education:
            extra_facts.append(f"- **Education**: {item.education}")
        extra_block = (
            "\n\n### Additional Information\n" + "\n".join(extra_facts)
            if extra_facts
            else ""
        )

        summary_en = (
            f"### Overview\n{item.organization} is hiring for **{item.title}** in "
            f"{item.location} ({item.job_type}).{dl_text}\n\n"
            f"### Key Responsibilities\n{item.raw_text[:2800]}\n\n"
            f"### Required Qualifications & Skills\n"
            + "\n".join(f"- {r}" for r in reqs[:10])
            + extra_block
        )[:4800]
        summary_np = (
            f"{item.organization} ले {item.location} का लागि '{item.title}' पदमा योग्य उम्मेदवारबाट दरखास्त आह्वान गरेको छ।"
        )
        req_text = "\n".join(f"- {r}" for r in reqs[:15])
        about = (item.about_org_raw or "").strip()[:2800]
        how = (
            f"Review full notice and apply at the original source ({item.source_name}): "
            f"{item.source_url}"
        )[:1450]

    seo_title = f"{item.title[:46].strip()} | JobsGhar"[:60]
    meta_desc = (
        f"{item.organization} — {item.title} ({item.location}).{dl_text} Verified details on JobsGhar."
    )[:155]
    merged_keywords = list(
        dict.fromkeys(
            (item.keywords_hint or [])
            + dict_skills[:6]
            + [item.category, f"{item.location} Nepal", "JobsGhar"]
        )
    )[:10]

    return WriterSeoOutput(
        summary_en=summary_en,
        summary_np=summary_np,
        requirements=reqs[:15],
        requirements_text=req_text[:4800],
        skills=dict_skills,
        about_company=about[:2800],
        how_to_apply=how[:1450],
        seo_title=seo_title,
        meta_description=meta_desc,
        slug=slugify(f"{item.organization}-{item.title}", 72),
        keywords=merged_keywords,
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
    Format and lightly paraphrase extracted job/tender/blog content using google-genai
    Structured Outputs, preserving 100% of original details in JobsGhar's exact layout.
    """
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model_name = os.getenv("GEMINI_TEXT_MODEL", "gemini-2.5-flash")

    if not api_key:
        return (
            _deterministic_fallback(item, deadline_ad),
            "GEMINI_API_KEY not set; generated deterministic draft copy (review before publishing)",
        )

    dict_skills = extract_dictionary_skills(f"{item.title}\n{item.raw_text}")

    try:
        from google import genai  # type: ignore
        from google.genai import types  # type: ignore

        client = genai.Client(api_key=api_key)
        if item.type == "blog":
            mode_instruction = (
                "You are JobsGhar's editorial writer drafting an original, actionable career, "
                "Lok Sewa, or e-GP guide for Nepal using clear '### ' markdown headings and '- ' bullets."
            )
        else:
            mode_instruction = (
                "You are JobsGhar's newsroom editor formatting a Nepal job or tender notice.\n"
                "CRITICAL RULES:\n"
                "1. DO NOT summarize, shorten, or omit details from the original posting.\n"
                "2. Preserve 100% of factual information: every responsibility, technical skill, tool, "
                "qualification, academic degree, experience requirement, vacancy count, salary/benefits (if stated), "
                "location, deadlines (AD & BS), IFB/advertisement number, and application step.\n"
                "3. Apply ONLY light word-level / sentence-structure rephrasing on narrative prose to avoid "
                "verbatim copyright copying.\n"
                "4. NEVER invent details not present on the source page; leave optional fields (such as salary "
                "or about_company) empty if not stated.\n"
                "5. Use JobsGhar's exact markdown headings in summary_en: "
                "'### Overview', '### Key Responsibilities', '### Required Qualifications & Skills', "
                "and '### Additional Information' (only when extra facts/benefits exist).\n"
                "6. Format requirements_text as a clean checklist with one '- ' bullet per line."
            )

        prompt = (
            f"{mode_instruction}\n\n"
            f"Content type: {item.type}\n"
            f"Title: {item.title}\n"
            f"Organization: {item.organization}\n"
            f"Location (Nepal District): {item.location}\n"
            f"Category: {item.category}\n"
            f"Employment Type: {item.job_type} | Experience: {item.experience_level}\n"
            f"Education: {item.education or 'Not stated'} | Vacancy Count: {item.vacancy_count or 'Not stated'}\n"
            f"Salary: {item.salary or 'Not stated'}\n"
            f"Notice/IFB #: {item.notice_number or 'N/A'} | Budget: {item.estimated_budget or 'N/A'}\n"
            f"Deadline (AD): {deadline_ad or 'N/A'} | Deadline (BS): {item.deadline_bs or 'N/A'}\n"
            f"Detected CV-matcher skills: {', '.join(dict_skills) if dict_skills else 'None detected'}\n"
            f"Source: {item.source_name} ({item.source_url})\n\n"
            f"Full extracted detail-page content:\n{item.raw_text[:7000]}\n\n"
            f"Strict length caps (enforced by Firestore rules):\n"
            f"- summary_en <= 4800 chars\n"
            f"- requirements_text <= 4800 chars (one '- ' bullet per line)\n"
            f"- about_company <= 2800 chars (empty string if not stated on page)\n"
            f"- how_to_apply <= 1450 chars (include required documents + 'Apply at Original Source' URL)\n"
            f"- seo_title <= 60 chars; meta_description <= 155 chars\n"
            f"- slug: lowercase a-z, 0-9, hyphens only\n"
            f"- summary_np: clean, natural Nepali (Devanagari)\n"
        )

        resp = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=WriterSeoOutput,
                temperature=0.2,
            ),
        )
        parsed = WriterSeoOutput.model_validate_json(resp.text)
        parsed.summary_en = parsed.summary_en.strip()[:4800]
        parsed.requirements = [r.strip() for r in parsed.requirements if r and r.strip()][:15]
        if not parsed.requirements_text.strip() and parsed.requirements:
            parsed.requirements_text = "\n".join(f"- {r}" for r in parsed.requirements)
        parsed.requirements_text = parsed.requirements_text.strip()[:4800]
        parsed.skills = list(dict.fromkeys([s.strip() for s in parsed.skills if s.strip()] + dict_skills))[:15]
        parsed.about_company = parsed.about_company.strip()[:2800]
        parsed.how_to_apply = parsed.how_to_apply.strip()[:1450]
        parsed.seo_title = parsed.seo_title.strip()[:60]
        parsed.meta_description = parsed.meta_description.strip()[:155]
        parsed.slug = slugify(parsed.slug or parsed.seo_title, 72)
        parsed.keywords = list(dict.fromkeys([k.strip() for k in parsed.keywords if k.strip()] + parsed.skills[:5]))[:12]
        return parsed, None
    except Exception as exc:
        return (
            _deterministic_fallback(item, deadline_ad),
            f"Gemini API fallback used ({exc.__class__.__name__}); review summary before publishing",
        )

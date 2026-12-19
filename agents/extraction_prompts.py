"""
Modular few-shot extraction prompts, anti-hallucination URL allowlist validator,
and locked-field pass-through helpers for JobsGhar.
"""

from __future__ import annotations

from typing import Any
from urllib.parse import urlparse

from link_extractor import HarvestedLink, LinkHarvestResult

FEW_SHOT_JOB_EXAMPLE = """
Example A (Job Listing — EN + NP mixed):
Input Candidates:
- L1: [apply] Apply Online -> https://careers.examplebank.com.np/apply/42
- L2: [document (syllabus) [pdf]] Download Syllabus PDF -> https://careers.examplebank.com.np/docs/syllabus.pdf
Input Text:
"Vacancy Code: EB-2083-07 | Position: Junior Officer (Kathmandu). Apply online or email hr@examplebank.com.np before 2027-01-20 (2083-10-06), 17:00 hrs."
Expected JSON:
{
  "title": "Junior Officer",
  "organization": "Example Bank Ltd.",
  "reference_number": "EB-2083-07",
  "apply_link_id": "L1",
  "document_link_ids": ["L2"],
  "application_email": "hr@examplebank.com.np",
  "deadline_ad": "2027-01-20",
  "deadline_bs": "2083-10-06",
  "closing_time": "17:00 hrs"
}
""".strip()

FEW_SHOT_TENDER_EXAMPLE = """
Example B (EOI / RFQ / Bid / Tender Notice):
Input Candidates:
- L1: [document (tor) [pdf]] Download ToR (PDF) -> https://ngoportal.org.np/files/tor-wash-2083.pdf
- L2: [document (corrigendum) [pdf]] Corrigendum Notice -> https://ngoportal.org.np/files/corrigendum-1.pdf
- L3: [apply] Submit Bid via e-GP -> https://bolpatra.gov.np/egp/bid/9912
Input Text:
"Invitation for Bids (IFB No: NCB-WASH-2083/84-04) — Pre-bid meeting: 2027-01-05. Bid Security: NPR 150,000. Document Fee: NPR 3,000. Closing: 2027-01-18 12:00 PM."
Expected JSON:
{
  "title": "Construction of Community Water Supply System",
  "notice_subtype": "ifb",
  "reference_number": "NCB-WASH-2083/84-04",
  "apply_link_id": "L3",
  "document_link_ids": ["L1", "L2"],
  "pre_bid_date": "2027-01-05",
  "bid_security": "NPR 150,000",
  "doc_fee": "NPR 3,000",
  "deadline_ad": "2027-01-18",
  "closing_time": "12:00 PM"
}
""".strip()

FEW_SHOT_BLOG_EXAMPLE = """
Example C (Blog / Career Guide):
Input Candidates:
- L1: [reference] Public Service Commission Official Portal -> https://psc.gov.np/syllabus/section-officer
Input Text:
"Author: Editorial Team | Date: 2026-12-15. How to prepare for Lok Sewa Section Officer exams..."
Expected JSON:
{
  "title": "Lok Sewa Section Officer Preparation Guide",
  "reference_link_ids": ["L1"],
  "key_takeaways": ["Check the official syllabus before starting", "Practice previous papers"]
}
""".strip()


FEW_SHOT_MULTI_POSITION_JOB_EXAMPLE = """
Example A2 (Multi-Position "Various Positions" Listing):
Input Candidates:
- L1: [document (job_description)] Admin and Finance Officer, Kathmandu — Job Description -> https://drive.google.com/uc?export=download&id=1abc
- L2: [document (job_description)] Social Worker, Kathmandu — Job Description -> https://drive.google.com/uc?export=download&id=2def
- L3: [document (job_description)] Child Protection Officer, Pokhara — Job Description -> https://drive.google.com/uc?export=download&id=3ghi
- L4: [document (application_form)] Job-Application-Form -> https://org.sharepoint.com/:w:/g/personal/form
Input Text:
"Vacancy Announcement: 1. Admin and Finance Officer, Kathmandu - 1 (Job Description: LINK) 2. Social Worker, Kathmandu - 1 (Job Description: LINK) 3. Child Protection Officer, Pokhara - 1 (Job Description: LINK). Send CV and Application Form to hr@example.org.np before 24 Dec 2026."
Expected JSON:
{
  "title": "Various Positions (Admin & Finance Officer, Social Worker, Child Protection Officer)",
  "organization": "Example NGO Nepal",
  "document_link_ids": ["L1", "L2", "L3", "L4"],
  "application_email": "hr@example.org.np",
  "deadline_ad": "2026-12-24",
  "positions": [
    {"title": "Admin and Finance Officer", "location": "Kathmandu", "count": 1, "jd_link_id": "L1"},
    {"title": "Social Worker", "location": "Kathmandu", "count": 1, "jd_link_id": "L2"},
    {"title": "Child Protection Officer", "location": "Pokhara", "count": 1, "jd_link_id": "L3"}
  ]
}
""".strip()


def build_extraction_prompt_section(kind: str, harvest: LinkHarvestResult) -> str:
    """Return modular few-shot prompt block + harvested candidate ID table."""
    if kind == "job":
        example = f"{FEW_SHOT_JOB_EXAMPLE}\n\n{FEW_SHOT_MULTI_POSITION_JOB_EXAMPLE}"
    else:
        example = {
            "tender": FEW_SHOT_TENDER_EXAMPLE,
            "blog": FEW_SHOT_BLOG_EXAMPLE,
        }.get(kind, FEW_SHOT_JOB_EXAMPLE)
    return (
        f"### Few-Shot Reference\n{example}\n\n"
        "### Harvested Link Candidates (SELECT BY ID OR VERBATIM URL ONLY — NEVER INVENT URLs)\n"
        f"{harvest.candidate_table_text(limit=35)}\n"
    )


def _norm_url_for_allowlist(url: str) -> str:
    try:
        p = urlparse(url.strip())
        return f"{p.scheme.lower()}://{p.netloc.lower()}{p.path.rstrip('/')}?{p.query}".rstrip("?")
    except Exception:
        return url.strip().rstrip("/")


def validate_extracted_links(
    *,
    proposed_apply_url: str = "",
    proposed_document_links: list[dict[str, Any]] | None = None,
    proposed_reference_links: list[dict[str, Any]] | None = None,
    harvest: LinkHarvestResult,
    original_source_url: str = "",
) -> dict[str, Any]:
    """
    Anti-hallucination URL allowlist:
    Validates every returned URL strictly against `original_source_url` +
    `harvest.candidates`. Any fabricated/unharvested URL is dropped and flagged.
    """
    allow_map: dict[str, HarvestedLink] = {}
    allowed_norms: set[str] = set()
    if original_source_url:
        allowed_norms.add(_norm_url_for_allowlist(original_source_url))
    for c in harvest.candidates:
        norm = _norm_url_for_allowlist(c.url)
        allowed_norms.add(norm)
        allow_map[norm] = c

    rejected_urls: list[str] = []

    def is_allowed(u: str) -> bool:
        if not u or not u.strip():
            return False
        low = u.strip().lower()
        if not low.startswith(("http://", "https://", "mailto:")):
            return False
        return _norm_url_for_allowlist(u) in allowed_norms

    valid_apply = ""
    if proposed_apply_url:
        if is_allowed(proposed_apply_url):
            valid_apply = proposed_apply_url.strip()
        else:
            rejected_urls.append(proposed_apply_url.strip())
    if not valid_apply and harvest.apply_url:
        valid_apply = harvest.apply_url

    valid_docs: list[dict[str, Any]] = []
    seen_doc_urls: set[str] = set()
    for d in proposed_document_links or []:
        u = str(d.get("url") or "").strip()
        if not u:
            continue
        if is_allowed(u):
            norm = _norm_url_for_allowlist(u)
            if norm not in seen_doc_urls:
                seen_doc_urls.add(norm)
                valid_docs.append(d)
        else:
            rejected_urls.append(u)
    # Always preserve deterministic harvested documents even if LLM omitted them
    for c in harvest.document_links:
        norm = _norm_url_for_allowlist(c.url)
        if norm not in seen_doc_urls:
            seen_doc_urls.add(norm)
            valid_docs.append(c.to_dict())

    valid_refs: list[dict[str, Any]] = []
    seen_ref_urls: set[str] = set()
    for r in proposed_reference_links or []:
        u = str(r.get("url") or "").strip()
        if not u:
            continue
        if is_allowed(u):
            norm = _norm_url_for_allowlist(u)
            if norm not in seen_ref_urls:
                seen_ref_urls.add(norm)
                valid_refs.append(r)
        else:
            rejected_urls.append(u)
    for c in harvest.reference_links:
        norm = _norm_url_for_allowlist(c.url)
        if norm not in seen_ref_urls:
            seen_ref_urls.add(norm)
            valid_refs.append(c.to_dict())

    return {
        "apply_url": valid_apply,
        "document_links": valid_docs,
        "reference_links": valid_refs,
        "rejected_hallucinated_urls": rejected_urls,
    }

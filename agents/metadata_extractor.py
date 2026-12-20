"""
Deterministic Reference Number & Supporting Metadata Extractor for JobsGhar.

Extracts English & Nepali reference identifiers (IFB/EOI/RFQ/RFP/Bid/Vacancy/
चलानी नं./विज्ञापन नं./बोलपत्र नं.) plus supporting fields from HTML, tables,
and OCR/Preeti-converted text.
"""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass
from typing import Optional

from bs4 import BeautifulSoup

from preeti_convert import convert_preeti_if_needed

_REF_PATTERNS: list[re.Pattern[str]] = [
    re.compile(
        r"\b(?:IFB|EOI|RFQ|RFP)\s*(?:No\.?|Number|ID|Code|#)?\s*[:\-–#]\s*"
        r"([A-Z0-9][A-Z0-9\-/._]{2,45})",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:IFB|EOI|RFQ|RFP|Bid|Tender|Contract|Procurement|Notice|Ref(?:erence)?|Vacancy|Job|Re-?advertisement|Corrigendum)"
        r"\s+(?:No\.?|Number|ID|Code|#)\s*[:\-–#]?\s*([A-Z0-9][A-Z0-9\-/._]{2,45})",
        re.IGNORECASE,
    ),
    re.compile(
        r"(?:बोलपत्र|सूचना|विज्ञापन|चलानी|प\.?\s*सं\.?|दरभाउपत्र|प्रस्ताव|ठेक्का)\s*(?:नं\.?|नम्बर|संख्या)\s*[:\-–]?\s*"
        r"([0-9०-९A-Za-z][0-9०-९A-Za-z\-/._]{1,40})"
    ),
]

_NOISE_REF_VALUES = frozenset(
    {"width", "height", "seeker", "snepal", "jobsnepal", "detail", "none", "null", "undefined", "true", "false"}
)

_COOKIE_ANALYTICS_RE = re.compile(
    r"(?:cookie|gdpr|consent|analytics|statcounter|navbar|site-header|site-footer|breadcrumb)",
    re.IGNORECASE,
)

_TIME_RE = re.compile(
    r"(?:closing\s+time|before|by|until|समय)\s*[:\-–]?\s*"
    r"(\d{1,2}[:.]\d{2}\s*(?:AM|PM|hrs|बजे)?|\d{1,2}\s*(?:AM|PM|बजे))",
    re.IGNORECASE,
)
_PRE_BID_RE = re.compile(
    r"pre[-\s]?bid\s*(?:meeting|conference)?\s*(?:date|on)?\s*[:\-–]?\s*([A-Za-z0-9,/\-\s]{6,40})",
    re.IGNORECASE,
)
_BID_SEC_RE = re.compile(
    r"(?:bid\s*security|earnest\s*money|धरौटी)\s*[:\-–]?\s*((?:NPR|NRs\.?|Rs\.?|USD|\$|रु\.?)\s*[\d,]+(?:\.\d+)?)",
    re.IGNORECASE,
)
_DOC_FEE_RE = re.compile(
    r"(?:document\s*fee|bid\s*doc(?:ument)?\s*(?:cost|fee)|दस्तुर)\s*[:\-–]?\s*((?:NPR|NRs\.?|Rs\.?|USD|\$|रु\.?)\s*[\d,]+(?:\.\d+)?)",
    re.IGNORECASE,
)
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b")


@dataclass
class ExtractedMetadata:
    reference_number: str = ""
    notice_subtype: str = ""
    issuing_organization: str = ""
    application_email: str = ""
    submission_address: str = ""
    closing_time: str = ""
    pre_bid_date: str = ""
    bid_security: str = ""
    doc_fee: str = ""

    def to_dict(self) -> dict[str, str]:
        return asdict(self)


def _clean_html_to_visible_text(raw_html: str) -> tuple[str, str, list[str]]:
    """Strip scripts, styles, nav, header, footer, aside, and cookie/analytics containers."""
    soup = BeautifulSoup(raw_html or "", "lxml")
    for tag in soup.find_all(["script", "style", "noscript", "svg", "nav", "header", "footer", "aside"]):
        tag.decompose()
    for tag in list(soup.find_all(True)):
        if not getattr(tag, "attrs", None):
            continue
        id_cls = " ".join([str(tag.get("id") or ""), *list(tag.get("class") or [])])
        if id_cls and _COOKIE_ANALYTICS_RE.search(id_cls):
            if tag.name not in ("html", "body", "main", "article"):
                tag.decompose()

    h1_el = soup.find("h1")
    h1_text = " ".join(h1_el.get_text(" ", strip=True).split()) if h1_el else ""

    table_rows: list[str] = []
    for tr in soup.find_all("tr"):
        cells = [" ".join(c.get_text(" ", strip=True).split()) for c in tr.find_all(["th", "td"])]
        if len(cells) >= 2:
            table_rows.append(f"{cells[0]}: {' '.join(cells[1:])}")

    visible_text = soup.get_text("\n", strip=True)
    return h1_text, visible_text, table_rows


def detect_notice_subtype(title: str, text: str, reference_number: str = "") -> str:
    """
    Derive subtype primarily from title / H1 / reference prefix.
    Reserve 'corrigendum' for notices whose title/H1 actually says corrigendum/addendum/संशोधन.
    """
    title_low = (title or "").lower()
    if any(k in title_low for k in ("corrigendum", "addendum", "संशोधन", "परिशिष्ट")):
        return "corrigendum"

    scopes = [title_low]
    if reference_number:
        scopes.append(reference_number.lower())
    scopes.append(f"{title}\n{text[:1500]}".lower())

    for scope in scopes:
        if re.search(r"\beoi\b", scope) or "expression of interest" in scope:
            return "eoi"
        if re.search(r"\brfq\b", scope) or "request for quotation" in scope:
            return "rfq"
        if re.search(r"\brfp\b", scope) or "request for proposal" in scope or "प्रस्ताव" in scope:
            return "rfp"
        if "quotation" in scope or "दरभाउपत्र" in scope:
            return "quotation"
        if re.search(r"\bconsultan(?:t|cy|cies)|consulting\b", scope) or "परामर्श" in scope:
            return "consultancy"
        if re.search(r"\bifb\b", scope) or "invitation for bids" in scope:
            return "ifb"
        if re.search(r"\b(?:bid|ncb|icb)\b", scope) or "बोलपत्र" in scope or "शिलबन्दी" in scope:
            return "bid"
        if re.search(r"\b(?:tender|procurement|notice)\b", scope):
            return "other"
    return ""


def extract_reference_number(text: str) -> str:
    if not text:
        return ""
    for pat in _REF_PATTERNS:
        for m in pat.finditer(text):
            val = " ".join(m.group(1).split()).strip(" .,:;-")
            if not val or len(val) < 2:
                continue
            if val.lower() in _NOISE_REF_VALUES:
                continue
            if re.fullmatch(r"[0-9a-fA-F]{6}", val):
                continue
            if re.fullmatch(r"20\d{2}", val):
                continue
            if not re.search(r"[0-9०-९]", val):
                continue
            return val[:80]
    return ""


def extract_notice_metadata(
    *,
    title: str = "",
    raw_text: str = "",
    html: str = "",
    default_organization: str = "",
) -> ExtractedMetadata:
    """
    Extract reference numbers and structured procurement/job metadata from
    title, cleaned HTML tables/main text, and Preeti/OCR-normalized body text.
    """
    converted_title, _ = convert_preeti_if_needed(title)

    clean_raw = raw_text or ""
    if "<" in clean_raw and "</" in clean_raw:
        _, clean_raw, _ = _clean_html_to_visible_text(clean_raw)
    converted_body, _ = convert_preeti_if_needed(clean_raw)

    h1_text = ""
    html_table_parts: list[str] = []
    html_visible = ""
    if html:
        h1_text, html_visible, html_table_parts = _clean_html_to_visible_text(html)
        if h1_text:
            h1_text, _ = convert_preeti_if_needed(h1_text)

    effective_title = h1_text or converted_title
    combined = "\n".join(p for p in [converted_title, h1_text, *html_table_parts, converted_body or html_visible] if p)
    ref_no = extract_reference_number(combined)
    subtype = detect_notice_subtype(effective_title, converted_body or html_visible, reference_number=ref_no)

    email = ""
    for em in _EMAIL_RE.findall(combined):
        if not em.lower().endswith((".png", ".jpg", ".webp")):
            email = em.lower()
            break

    closing_time = ""
    tm = _TIME_RE.search(combined)
    if tm:
        closing_time = " ".join(tm.group(1).split())[:40]

    pre_bid = ""
    pbm = _PRE_BID_RE.search(combined)
    if pbm:
        pre_bid = " ".join(pbm.group(1).split()).strip(" .,:;")[:60]

    bid_sec = ""
    bsm = _BID_SEC_RE.search(combined)
    if bsm:
        bid_sec = " ".join(bsm.group(1).split())[:50]

    doc_fee = ""
    dfm = _DOC_FEE_RE.search(combined)
    if dfm:
        doc_fee = " ".join(dfm.group(1).split())[:50]

    return ExtractedMetadata(
        reference_number=ref_no,
        notice_subtype=subtype,
        issuing_organization=default_organization.strip()[:160],
        application_email=email,
        closing_time=closing_time,
        pre_bid_date=pre_bid,
        bid_security=bid_sec,
        doc_fee=doc_fee,
    )

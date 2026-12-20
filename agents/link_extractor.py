"""
Deterministic Link & Button Harvester for JobsGhar.

Runs BEFORE HTML-to-text stripping (for both static BeautifulSoup HTML and
rendered Playwright DOM) and also harvests/repairs plain-text & OCR URLs.
"""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass, field
from typing import Any, Literal, Optional
from urllib.parse import parse_qs, unquote, urljoin, urlparse

from bs4 import BeautifulSoup, Tag

LinkKind = Literal["apply", "document", "reference", "email", "source"]
DocType = Literal[
    "job_description",
    "tor",
    "rfp",
    "eoi",
    "rfq",
    "bid_document",
    "boq",
    "corrigendum",
    "addendum",
    "syllabus",
    "application_form",
    "notice_pdf",
    "other",
]

_DOC_EXTENSIONS = (".pdf", ".doc", ".docx", ".xls", ".xlsx", ".zip", ".rar", ".csv", ".ppt", ".pptx")

_GENERIC_ANCHOR_RE = re.compile(
    r"^(?:link|here|click\s*here|view|download|details?|jd|more|open|pdf|form|यहाँ|लिंक|विस्तृत|डाउनलोड)\.?$",
    re.IGNORECASE,
)

_SHORTENER_HOSTS = (
    "tinyurl.com",
    "bit.ly",
    "rb.gy",
    "shorturl.at",
    "cutt.ly",
    "t.ly",
)

_NOISE_HOSTS = (
    "pinterest.com",
    "doubleclick.net",
    "googlesyndication.com",
    "googletagmanager.com",
    "google-analytics.com",
    "statcounter.com",
    "hotjar.com",
    "clarity.ms",
    "addtoany.com",
    "sharethis.com",
)

_NOISE_URL_WORDS = (
    "/login",
    "/signin",
    "/sign-in",
    "/register",
    "/signup",
    "/sign-up",
    "/cookie",
    "/privacy",
    "/terms",
    "/sharer",
    "/share?",
    "intent/tweet",
    "javascript:",
)

_NOISE_LABEL_RE = re.compile(
    r"^(?:share|tweet|like|follow|login|log in|sign in|sign up|register|cookie|privacy|"
    r"terms|home|back|close|menu|search|skip to|advertisement)$",
    re.IGNORECASE,
)

_APPLY_LABEL_RE = re.compile(
    r"(?:apply\s*now|apply\s*online|apply\s*here|click\s*here\s*to\s*apply|"
    r"submit\s*(?:application|proposal|bid|eoi|rfq|rfp)|"
    r"\bapply\b|दरखास्त|आवेदन\s*(?:दिनुहोस्|गर्नुहोस्|फारम)?|अनलाइन\s*आवेदन)",
    re.IGNORECASE,
)

_DOC_LABEL_RE = re.compile(
    r"(?:download|डाउनलोड|job\s*description|detailed\s*jd|\bjd\b|jd_|कार्य\s*विवरण|पद\s*विवरण|"
    r"tor|terms\s+of\s+reference|rfp|eoi|rfq|boq|bill\s+of\s+quantities|"
    r"bid\s*doc(?:ument)?|tender\s*doc(?:ument)?|corrigendum|addendum|syllabus|पाठ्यक्रम|"
    r"application[\s\-_]*form|दरखास्त\s*फारम|फारम|सूचना|बोलपत्र|शिलबन्दी|दरभाउपत्र|प्रस्ताव|notice\s*pdf|vacancy)",
    re.IGNORECASE,
)

_LOGIN_GATE_RE = re.compile(
    r"(?:login\s+to\s+(?:download|apply|view)|sign\s+in\s+to\s+(?:download|apply)|"
    r"registered\s+bidders\s+only|लगइन\s+गर्नुहोस्|bolpatra\.gov\.np/egp)",
    re.IGNORECASE,
)

_ONCLICK_URL_RE = re.compile(
    r"""(?:window\.open|location\.href\s*=|location\.assign|downloadFile|openDocument)\s*\(\s*['"]([^'"]+)['"]""",
    re.IGNORECASE,
)
_ONCLICK_ASSIGN_RE = re.compile(
    r"""location(?:\.href)?\s*=\s*['"]([^'"]+)['"]""",
    re.IGNORECASE,
)

_PLAIN_URL_RE = re.compile(r"https?://[^\s<>\"'()]+", re.IGNORECASE)
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b")


@dataclass
class HarvestedLink:
    id: str
    label: str
    url: str
    kind: LinkKind
    doc_type: DocType = "other"
    file_ext: str = ""
    source_origin: str = "html_anchor"
    access_note: str = ""
    context: str = ""

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class LinkHarvestResult:
    candidates: list[HarvestedLink] = field(default_factory=list)
    apply_url: str = ""
    apply_via_portal: bool = False
    document_links: list[HarvestedLink] = field(default_factory=list)
    reference_links: list[HarvestedLink] = field(default_factory=list)
    emails: list[str] = field(default_factory=list)
    access_note: str = ""

    def allowed_urls(self, original_source_url: str = "") -> set[str]:
        urls = {c.url for c in self.candidates if c.url}
        if original_source_url:
            urls.add(original_source_url.strip())
        return urls

    def candidate_table_text(self, limit: int = 25) -> str:
        if not self.candidates:
            return "(No harvested external/document links)"
        lines = []
        for c in self.candidates[:limit]:
            ext_part = f" [{c.file_ext}]" if c.file_ext else ""
            doc_part = f" ({c.doc_type})" if c.kind == "document" else ""
            lines.append(f"- {c.id}: [{c.kind}{doc_part}{ext_part}] {c.label} -> {c.url}")
        return "\n".join(lines)


def _unwrap_redirect(url: str) -> str:
    try:
        parsed = urlparse(url)
        qs = parse_qs(parsed.query)
        for key in ("url", "u", "target", "redirect", "next", "q", "dest"):
            vals = qs.get(key)
            if vals:
                cand = unquote(vals[0]).strip()
                if cand.startswith(("http://", "https://")):
                    return cand
    except Exception:
        pass
    return url


def _is_bare_homepage(url: str) -> bool:
    try:
        p = urlparse(url)
        return p.path in ("", "/") and not p.query and not p.fragment
    except Exception:
        return False


def _is_noise_url(url: str, page_url: str) -> bool:
    if not url:
        return True
    low = url.strip().lower()
    if low.startswith(("#", "javascript:", "tel:", "data:")):
        return True
    if not low.startswith(("http://", "https://", "mailto:")):
        return True
    if any(w in low for w in _NOISE_URL_WORDS):
        return True
    try:
        host = (urlparse(url).hostname or "").lower()
        if any(host == nh or host.endswith(f".{nh}") for nh in _NOISE_HOSTS):
            return True
    except Exception:
        return True
    # Filter bare homepage links unless it's a mailto or explicit document
    if low.startswith(("http://", "https://")) and _is_bare_homepage(url):
        # Allow if same-host e-GP portal root only when login-gated, otherwise noise
        if "bolpatra.gov.np" not in low:
            return True
    # Same URL as the page itself is not an external apply/doc link
    if url.rstrip("/") == page_url.rstrip("/"):
        return True
    return False


def _file_ext_from_url(url: str) -> str:
    try:
        path = urlparse(url).path.lower()
        for ext in _DOC_EXTENSIONS:
            if path.endswith(ext):
                return ext.lstrip(".")
    except Exception:
        pass
    return ""


def _is_drive_or_doc_host(url: str) -> bool:
    try:
        parsed = urlparse(url)
        host = (parsed.hostname or "").lower()
        path = parsed.path.lower()
    except Exception:
        return False
    if host == "drive.google.com" and any(
        seg in path for seg in ("/file", "/open", "/uc", "/drive/")
    ):
        return True
    if host == "docs.google.com" and any(
        seg in path for seg in ("/document", "/spreadsheets", "/presentation")
    ):
        return True
    if host in ("dropbox.com", "www.dropbox.com", "dl.dropboxusercontent.com"):
        return True
    if host in ("onedrive.live.com", "1drv.ms") or host.endswith(".sharepoint.com"):
        return True
    if host in ("box.com", "app.box.com", "www.canva.com", "canva.com"):
        return True
    return False


def _is_shortener_host(url: str) -> bool:
    try:
        host = (urlparse(url).hostname or "").lower()
        return any(host == sh or host.endswith(f".{sh}") for sh in _SHORTENER_HOSTS)
    except Exception:
        return False


def classify_doc_type(label: str, url: str, context: str = "") -> DocType:
    blob = f"{label} {url} {context}".lower()
    if "corrigendum" in blob or "संशोधन" in blob:
        return "corrigendum"
    if "addendum" in blob or "परिशिष्ट" in blob:
        return "addendum"
    if "application form" in blob or "application-form" in blob or "दरखास्त फारम" in blob or "फारम" in blob:
        return "application_form"
    if "terms of reference" in blob or re.search(r"\btor\b", blob):
        return "tor"
    if re.search(r"\brfp\b", blob) or "request for proposal" in blob or "प्रस्ताव" in blob:
        return "rfp"
    if re.search(r"\beoi\b", blob) or "expression of interest" in blob:
        return "eoi"
    if re.search(r"\brfq\b", blob) or "request for quotation" in blob or "दरभाउपत्र" in blob:
        return "rfq"
    if re.search(r"\bboq\b", blob) or "bill of quantities" in blob:
        return "boq"
    if "bid doc" in blob or "tender doc" in blob or "बोलपत्र" in blob or "शिलबन्दी" in blob:
        return "bid_document"
    if "syllabus" in blob or "पाठ्यक्रम" in blob:
        return "syllabus"
    if (
        "job description" in blob
        or re.search(r"\bjd\b", blob)
        or "jd_" in blob
        or "कार्य विवरण" in blob
        or "पद विवरण" in blob
        or _is_drive_or_doc_host(url)
    ):
        return "job_description"
    if _file_ext_from_url(url) == "pdf" or "notice" in blob or "सूचना" in blob:
        return "notice_pdf"
    return "other"


def _build_smart_label(raw_label: str, context: str, doc_type: DocType) -> str:
    """Turn generic labels like 'LINK' or 'Here' into position-specific labels from context."""
    cleaned_raw = " ".join((raw_label or "").split()).strip()
    if cleaned_raw.lower().startswith("jd_") and len(cleaned_raw) > 4:
        role = cleaned_raw[3:].strip(" !:;-_")
        return f"{role} — Job Description"[:120]

    if not _GENERIC_ANCHOR_RE.match(cleaned_raw) and not cleaned_raw.lower().startswith(("http://", "https://")) and len(cleaned_raw) >= 4:
        return cleaned_raw[:120]

    ctx = " ".join((context or "").split())
    # Strip trailing generic label / boilerplate / raw URL from context
    ctx = re.sub(r"https?://\S+", "", ctx)
    ctx = re.sub(
        r"(?:Job\s*Description|Detailed\s*JD|\bJD\b|ToR|Terms\s*of\s*Reference|"
        r"Application\s*Form|कार्य\s*विवरण|पद\s*विवरण)\s*[:\-–]?\s*(?:LINK|Here|Click\s*Here|Download|View)?\s*$",
        "",
        ctx,
        flags=re.IGNORECASE,
    ).strip(" |:;-–")
    # Strip leading numbering like "1." or "2)"
    ctx = re.sub(r"^\d{1,2}[.)]\s*", "", ctx)
    # Strip trailing vacancy count like "- 1" or "– 2"
    ctx = re.sub(r"\s*[-–]\s*\d{1,2}\s*$", "", ctx).strip(" |:;-–")

    suffix_map = {
        "job_description": "Job Description",
        "tor": "Terms of Reference",
        "application_form": "Application Form",
        "syllabus": "Syllabus",
        "corrigendum": "Corrigendum",
        "addendum": "Addendum",
        "bid_document": "Bid Document",
        "boq": "BoQ",
        "rfp": "RFP",
        "eoi": "EOI",
        "rfq": "RFQ",
    }
    suffix = suffix_map.get(doc_type, "Document")
    if ctx and len(ctx) >= 3:
        return f"{ctx[:85]} — {suffix}"[:120]
    return suffix


def _classify_link(
    label: str, url: str, context: str, classes: str, source_origin: str = ""
) -> tuple[LinkKind, DocType, str]:
    ext = _file_ext_from_url(url)
    low_url = url.lower()
    if low_url.startswith("mailto:"):
        return "email", "other", ""

    # Application forms hosted on Google Forms / explicit apply routes are always 'apply'
    if any(p in low_url for p in ("/apply", "apply=", "form.gle/", "forms.gle/", "docs.google.com/forms")):
        return "apply", "other", ext

    is_doc_url = bool(ext) or _is_drive_or_doc_host(url)
    is_download_action = (
        source_origin in ("html_data-download", "html_data-file", "html_iframe", "html_embed", "html_object")
        or bool(re.search(r"\b(?:download|डाउनलोड)\b", f"{label} {classes}", re.IGNORECASE))
        or any(seg in low_url for seg in ("/uploads/", "/files/", "/docs/", "/download", "export=download"))
    )
    blob = f"{label} {classes} {context}".strip()

    if not _is_bare_homepage(url):
        # 1. Explicit doc URL (extension or Drive/Dropbox/OneDrive/SharePoint/Box)
        if is_doc_url:
            doc_type = classify_doc_type(label, url, context)
            return "document", doc_type, ext
        # 2. URL shortener or external HTTPS link inside notice body with clear JD/download context
        if _is_shortener_host(url) and (is_download_action or _DOC_LABEL_RE.search(blob)):
            if not _APPLY_LABEL_RE.search(label):
                return "document", classify_doc_type(label, url, context), ext
        if is_download_action and _DOC_LABEL_RE.search(blob):
            if not _APPLY_LABEL_RE.search(label):
                return "document", classify_doc_type(label, url, context), ext
        if source_origin in ("html_anchor", "body_text", "ocr_text") and not _APPLY_LABEL_RE.search(label):
            if re.search(
                r"(?:job\s*description|detailed\s*jd|\bjd\b|jd_|tor|terms\s+of\s+reference|"
                r"application[\s\-_]*form|कार्य\s*विवरण|पद\s*विवरण|दरखास्त\s*फारम)",
                blob,
                re.IGNORECASE,
            ):
                return "document", classify_doc_type(label, url, context), ext

    if _APPLY_LABEL_RE.search(blob):
        return "apply", "other", ext

    return "reference", "other", ext


def _parent_context(el: Tag) -> str:
    parts: list[str] = []
    # Check preceding siblings inside the same block (captures "1. Admin Officer <br> <b>Job Description: LINK</b>")
    prev_texts: list[str] = []
    cur = el.parent if isinstance(el.parent, Tag) and el.parent.name in ("b", "strong", "span", "em") else el
    for sib in cur.previous_siblings:
        if isinstance(sib, Tag):
            if sib.name in ("p", "div", "li", "h1", "h2", "h3", "h4"):
                t = " ".join(sib.get_text(" ", strip=True).split())
                if t and not _GENERIC_ANCHOR_RE.match(t):
                    prev_texts.append(t)
                break
            t = " ".join(sib.get_text(" ", strip=True).split())
            if t and not _GENERIC_ANCHOR_RE.match(t):
                prev_texts.append(t)
        else:
            t = " ".join(str(sib).split())
            if t and not _GENERIC_ANCHOR_RE.match(t):
                prev_texts.append(t)
        if len(" ".join(prev_texts)) > 120:
            break
    if prev_texts:
        prev_texts.reverse()
        parts.append(" ".join(prev_texts)[-120:])

    for parent in el.parents:
        if not isinstance(parent, Tag):
            continue
        if parent.name in ("li", "p", "tr", "td"):
            txt = " ".join(parent.get_text(" ", strip=True).split())
            if txt:
                parts.append(txt[:160])
            # If this <p>/<li> only says "Job Description: LINK", grab the preceding <p>/<li>/heading
            stripped_txt = re.sub(
                r"(?:Job\s*Description|Detailed\s*JD|\bJD\b|ToR|Application\s*Form|LINK|Here|Download)\s*[:\-–]?\s*",
                "",
                txt,
                flags=re.IGNORECASE,
            ).strip(" .,:;-–")
            if len(stripped_txt) < 4:
                prev_blk = parent.find_previous_sibling(["p", "li", "h2", "h3", "h4", "div"])
                if prev_blk:
                    ptxt = " ".join(prev_blk.get_text(" ", strip=True).split())
                    if ptxt:
                        parts.insert(0, ptxt[:120])
            break
        if parent.name in ("section", "article", "div"):
            heading = parent.find(["h1", "h2", "h3", "h4", "th", "strong"])
            if heading:
                parts.append(" ".join(heading.get_text(" ", strip=True).split())[:120])
                break
    return " | ".join(dict.fromkeys(p for p in parts if p))[:220]


def repair_ocr_wrapped_urls(text: str) -> str:
    """
    Cautiously join URLs that Tesseract OCR broke across a line break, e.g.:
      https://example.org/uploads/\nnotice-2083.pdf -> https://example.org/uploads/notice-2083.pdf
    """
    if not text:
        return text
    # Join when line ends with '/' or '-' inside a URL and next line starts with URL path chars
    return re.sub(
        r"(https?://[^\s<>\"']+[/-])\s*\n\s*([A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=%\-]+)",
        r"\1\2",
        text,
    )


_COOKIE_ANALYTICS_RE = re.compile(
    r"(?:cookie|gdpr|consent|analytics|statcounter|navbar|site-header|site-footer|breadcrumb|"
    r"similar-job|related-job|share|social)",
    re.IGNORECASE,
)


_PORTAL_DOMAINS = (
    "kumarijob.com",
    "jobejee.com",
    "kantipurjob.com",
    "merojob.com",
    "jobsnepal.com",
    "ramrojob.com",
    "merorojgari.com",
    "rollingnexus.com",
)
_JUNK_UTILITY_SLUGS = (
    "/about", "/about-us", "/faq", "/faqs", "/help", "/contact", "/contact-us",
    "/pricing", "/jobplan", "/job-plan", "/release-notes", "/account-deletion",
    "/terms", "/terms-and-conditions", "/privacy", "/privacy-policy",
    "/login", "/signin", "/sign-in", "/register", "/signup", "/sign-up",
    "/forgot-password", "/cookie", "/advertise",
)
_APP_STORE_HOSTS = ("play.google.com", "apps.apple.com", "itunes.apple.com")
_SHARE_URL_RE = re.compile(
    r"(?:facebook\.com/sharer|twitter\.com/intent|linkedin\.com/shareArticle|"
    r"api\.whatsapp\.com/send|wa\.me/\?text=|t\.me/share)",
    re.I,
)
_EGP_BACK_RE = re.compile(r"^\s*back\s+to\s+(?:projects?|list|home|search)\s*$", re.I)
_PORTAL_SOCIAL_SLUGS = (
    "kumarijob", "jobejee", "kantipurjob", "merojob", "jobsnepal", "ramrojob",
    "merorojgari", "rollingnexus", "bolpatra", "ppmo",
)


def is_junk_link(url: str, label: str = "", page_url: str = "") -> bool:
    """Shared filter for portal utility pages, app stores, share links, other jobs/employers, and e-GP nav."""
    raw = (url or "").strip()
    low = raw.lower()
    lbl = " ".join((label or "").split()).strip().lower()
    if not raw or low.startswith(("javascript:", "#", "mailto:undefined", "tel:undefined")):
        return True
    if _EGP_BACK_RE.match(lbl):
        return True

    parsed = urlparse(raw)
    host = (parsed.netloc or "").lower().split(":")[0]
    if host.startswith("www."):
        host = host[4:]
    path = (parsed.path or "").lower()

    if any(host == h or host.endswith("." + h) for h in _APP_STORE_HOSTS):
        return True
    if _SHARE_URL_RE.search(low):
        return True

    # Portal's own social profile links (e.g. facebook.com/kumarijob)
    if any(s in host for s in ("facebook.com", "twitter.com", "x.com", "instagram.com", "youtube.com", "tiktok.com", "linkedin.com")):
        if any(p in path for p in _PORTAL_SOCIAL_SLUGS):
            return True

    page_parsed = urlparse(page_url) if page_url else None
    page_host = (page_parsed.netloc or "").lower().split(":")[0] if page_parsed else ""
    if page_host.startswith("www."):
        page_host = page_host[4:]
    page_path = (page_parsed.path or "").rstrip("/").lower() if page_parsed else ""

    same_site = bool(page_host and (host == page_host or host.endswith("." + page_host)))
    is_portal = any(host == p or host.endswith("." + p) for p in _PORTAL_DOMAINS)

    if same_site or is_portal:
        if any(slug in path for slug in _JUNK_UTILITY_SLUGS):
            return True
        if path in ("", "/") or path in ("/jobs", "/search", "/jobseeker", "/employers", "/companies"):
            return True
        # Other employer profile pages or other job listings on the same portal
        if any(seg in path for seg in ("/employer/", "/company/", "/organization/", "/recruiter/", "/jobs-by-")):
            return True
        if same_site and page_path and path.rstrip("/") != page_path:
            # Allow explicit apply/download/attachment endpoints on the same page, drop other job detail links
            if not any(k in path for k in ("/apply", "/download", "/uploads", "/storage", "/attachment", "/file", ".pdf", ".doc")):
                return True

    # e-GP portal navigation back to project list
    if "bolpatra.gov.np" in host and any(k in path for k in ("projectlist", "searchproject", "home", "login")):
        return True

    return False


def _domain_label(url: str) -> str:
    host = (urlparse(url).netloc or "").lower().split(":")[0]
    if host.startswith("www."):
        host = host[4:]
    return host or "External Resource"


def _clean_non_generic_label(label: str, url: str, context_text: str = "") -> str:
    lbl = " ".join((label or "").split()).strip()
    if lbl and lbl.lower() not in ("link", "here", "click here", "view", "download", "details", "url"):
        return lbl[:80]
    ctx = " ".join((context_text or "").split()).strip()
    if ctx:
        # Take the sentence/clause around the link, max 60 chars
        first_sent = re.split(r"[.!?|\n]", ctx)[0].strip()
        if len(first_sent) >= 4:
            return first_sent[:60].rstrip(" ,;:-")
    path = urlparse(url).path or ""
    fname = path.rstrip("/").rsplit("/", 1)[-1]
    if fname and "." in fname and len(fname) <= 60:
        return fname
    return _domain_label(url)


def _strip_non_content_chrome(soup: BeautifulSoup, *, keep_card_apply_headers: bool = False) -> None:
    """Remove script, style, nav, footer, aside, global header, similar jobs, and cookie/analytics containers."""
    for tag in soup.find_all(["script", "style", "noscript", "svg", "nav", "footer", "aside"]):
        tag.decompose()
    for tag in soup.select("[role='navigation'], [class*='footer'], [class*='sidebar'], [class*='related'], [class*='similar'], [class*='share'], [class*='app-download']"):
        if tag.name not in ("html", "body", "main", "article"):
            tag.decompose()
    for tag in soup.find_all("header"):
        inside_main = tag.find_parent(["main", "article"]) is not None
        if keep_card_apply_headers and inside_main:
            continue
        tag.decompose()
    for tag in list(soup.find_all(True)):
        if not getattr(tag, "attrs", None):
            continue
        id_cls = " ".join([str(tag.get("id") or ""), *list(tag.get("class") or [])])
        if id_cls and _COOKIE_ANALYTICS_RE.search(id_cls):
            if tag.name not in ("html", "body", "main", "article"):
                tag.decompose()


def _select_detail_scope(soup: BeautifulSoup, detail_selector: str = "") -> Tag | BeautifulSoup:
    if detail_selector:
        for sel in [s.strip() for s in detail_selector.split(",") if s.strip()]:
            cand = soup.select_one(sel)
            if cand is not None and len(cand.get_text(" ", strip=True)) >= 250:
                return cand
    for sel in (".job-details", ".job-detail", ".tender-detail", ".notice-detail", "article", "main"):
        cand = soup.select_one(sel)
        if cand is not None and len(cand.get_text(" ", strip=True)) >= 200:
            return cand
    return soup


def extract_links_from_html(
    html: str,
    page_url: str,
    *,
    ocr_text: str = "",
    detail_selector: str = "",
) -> LinkHarvestResult:
    """
    Harvest all actionable apply, document, email, and reference links from raw HTML
    (and optionally OCR text) BEFORE HTML-to-text stripping.
    """
    soup = BeautifulSoup(html or "", "lxml")
    _strip_non_content_chrome(soup, keep_card_apply_headers=True)
    scope = _select_detail_scope(soup, detail_selector=detail_selector)
    page_text = scope.get_text(" ", strip=True)
    combined_gate_blob = f"{page_text}\n{ocr_text}"
    page_access_note = (
        "Portal/document may require login or session on the official site."
        if _LOGIN_GATE_RE.search(combined_gate_blob)
        else ""
    )

    raw_candidates: list[tuple[str, str, str, str, str]] = []
    # Tuple: (label, raw_url, source_origin, classes, context)

    # 1. Standard <a href="..."> inside detail scope
    for a in scope.find_all("a", href=True):
        raw_href = (a.get("href") or "").strip()
        if not raw_href:
            continue
        label = (
            " ".join(a.get_text(" ", strip=True).split())
            or (a.get("aria-label") or "").strip()
            or (a.get("title") or "").strip()
            or "Link"
        )
        classes = " ".join(a.get("class") or [])
        raw_candidates.append((label, raw_href, "html_anchor", classes, _parent_context(a)))

    # 2. Button / JS attributes (data-href, data-url, data-download, onclick) inside detail scope
    for el in scope.find_all(True):
        classes = " ".join(el.get("class") or [])
        label = (
            " ".join(el.get_text(" ", strip=True).split())
            or (el.get("aria-label") or "").strip()
            or (el.get("title") or "").strip()
            or "Action"
        )
        ctx = _parent_context(el)
        for attr in ("data-href", "data-url", "data-download", "data-file"):
            val = (el.get(attr) or "").strip()
            if val:
                raw_candidates.append((label, val, f"html_{attr}", classes, ctx))
        onclick = (el.get("onclick") or "").strip()
        if onclick:
            for m in _ONCLICK_URL_RE.finditer(onclick):
                raw_candidates.append((label, m.group(1).strip(), "html_onclick", classes, ctx))
            for m in _ONCLICK_ASSIGN_RE.finditer(onclick):
                raw_candidates.append((label, m.group(1).strip(), "html_onclick", classes, ctx))

    # 3. <form action="..."> inside detail scope
    for form in scope.find_all("form", action=True):
        action = (form.get("action") or "").strip()
        if action:
            submit_btn = form.find(["button", "input"])
            btn_label = ""
            if submit_btn:
                btn_label = (
                    " ".join(submit_btn.get_text(" ", strip=True).split())
                    or (submit_btn.get("value") or "").strip()
                )
            raw_candidates.append(
                (btn_label or "Submit Form", action, "html_form", "", _parent_context(form))
            )

    # 4. <iframe src>, <embed src>, <object data> inside detail scope
    for tag_name, attr in (("iframe", "src"), ("embed", "src"), ("object", "data")):
        for el in scope.find_all(tag_name):
            val = (el.get(attr) or "").strip()
            if val:
                title = (el.get("title") or "").strip() or "Embedded Notice Document"
                raw_candidates.append((title, val, f"html_{tag_name}", "", _parent_context(el)))

    # 5. Plain-text URLs & emails in body + repaired OCR text (preserve line context for URLs)
    repaired_ocr = repair_ocr_wrapped_urls(ocr_text)
    scope_lines = scope.get_text("\n", strip=True)
    plain_blob = f"{scope_lines}\n{repaired_ocr}"
    for line in plain_blob.splitlines():
        for m in _PLAIN_URL_RE.finditer(line):
            raw_url = m.group(0).rstrip(".,;)]")
            origin = "ocr_text" if repaired_ocr and raw_url in repaired_ocr else "body_text"
            raw_candidates.append(("", raw_url, origin, "", line[:180]))

    emails: list[str] = []
    for em in _EMAIL_RE.findall(plain_blob):
        low_em = em.lower()
        if low_em not in emails and not low_em.endswith((".png", ".jpg", ".webp")):
            emails.append(low_em)

    # Resolve, filter, deduplicate strictly by normalized URL (never by anchor text), and classify
    seen_urls: set[str] = set()
    harvested: list[HarvestedLink] = []
    for label, raw_url, origin, classes, ctx in raw_candidates:
        if _NOISE_LABEL_RE.match(label.strip()):
            continue
        if raw_url.lower().startswith("mailto:"):
            resolved = raw_url.strip()
        else:
            resolved = _unwrap_redirect(urljoin(page_url, raw_url))
        if _is_noise_url(resolved, page_url) or is_junk_link(resolved, label, page_url):
            continue
        norm_key = resolved.rstrip("/")
        if norm_key in seen_urls:
            continue
        seen_urls.add(norm_key)

        kind, doc_type, ext = _classify_link(label, resolved, ctx, classes, origin)
        if kind == "document":
            final_label = _build_smart_label(label, ctx, doc_type)
        else:
            final_label = _clean_non_generic_label(label, resolved, ctx)
        if final_label.strip().lower() == "link":
            final_label = _clean_non_generic_label("", resolved, ctx)
        link_id = f"L{len(harvested) + 1}"
        harvested.append(
            HarvestedLink(
                id=link_id,
                label=final_label[:120],
                url=resolved[:500],
                kind=kind,
                doc_type=doc_type,
                file_ext=ext,
                source_origin=origin,
                access_note=page_access_note if ("bolpatra.gov.np" in resolved.lower() or page_access_note) else "",
                context=ctx,
            )
        )

    apply_links = [c for c in harvested if c.kind == "apply"]
    doc_links = [c for c in harvested if c.kind == "document"]
    ref_links = [c for c in harvested if c.kind == "reference"]

    # Apply priority: (a) mailto/email in body, (b) form URL, (c) off-portal apply, (d) portal apply
    page_host = (urlparse(page_url).netloc or "").lower().split(":")[0]
    if page_host.startswith("www."):
        page_host = page_host[4:]
    is_portal_page = any(page_host == p or page_host.endswith("." + p) for p in _PORTAL_DOMAINS)

    def _is_off_portal(u: str) -> bool:
        h = (urlparse(u).netloc or "").lower().split(":")[0]
        if h.startswith("www."):
            h = h[4:]
        if not h:
            return False
        return not (page_host and (h == page_host or h.endswith("." + page_host)))

    _FORM_HOSTS = ("forms.gle", "docs.google.com/forms", "typeform.com", "jotform.com", "surveymonkey.com", "tally.so", "kobotoolbox.org")
    resolved_apply_url = ""
    apply_via_portal = False

    mailto_apply = next((c for c in apply_links if c.url.lower().startswith("mailto:")), None)
    if mailto_apply:
        resolved_apply_url = mailto_apply.url
    else:
        form_link = next((c for c in harvested if any(fh in c.url.lower() for fh in _FORM_HOSTS)), None)
        if form_link:
            resolved_apply_url = form_link.url
        else:
            off_portal_apply = next((c for c in apply_links if _is_off_portal(c.url)), None)
            if off_portal_apply:
                resolved_apply_url = off_portal_apply.url
            elif emails:
                resolved_apply_url = f"mailto:{emails[0]}"
            elif apply_links and is_portal_page:
                resolved_apply_url = page_url
                apply_via_portal = True
            elif apply_links:
                resolved_apply_url = apply_links[0].url
            elif is_portal_page and re.search(r"\bapply\s*(?:now|online|for\s+this\s+job)?\b", (html or ""), re.I):
                resolved_apply_url = page_url
                apply_via_portal = True

    if "bolpatra.gov.np" in page_url.lower() and not doc_links:
        page_access_note = "bidding documents require e-GP login"

    if page_access_note and not resolved_apply_url and not doc_links and page_url:
        harvested.append(
            HarvestedLink(
                id=f"L{len(harvested) + 1}",
                label="Official Portal Notice (Login Required)",
                url=page_url[:500],
                kind="source",
                doc_type="other",
                source_origin="portal_gate",
                access_note=page_access_note,
            )
        )

    return LinkHarvestResult(
        candidates=harvested,
        apply_url=resolved_apply_url,
        apply_via_portal=apply_via_portal,
        document_links=doc_links,
        reference_links=ref_links,
        emails=emails[:5],
        access_note=page_access_note,
    )

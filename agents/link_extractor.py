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

_NOISE_HOSTS = (
    "facebook.com",
    "fb.com",
    "twitter.com",
    "x.com",
    "linkedin.com",
    "instagram.com",
    "youtube.com",
    "youtu.be",
    "t.me",
    "wa.me",
    "whatsapp.com",
    "viber.com",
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
    r"(?:apply\s*now|apply\s*online|apply\s*here|submit\s*(?:application|proposal|bid|eoi|rfq|rfp)|"
    r"\bapply\b|दरखास्त|आवेदन\s*(?:दिनुहोस्|गर्नुहोस्|फारम)?|अनलाइन\s*आवेदन)",
    re.IGNORECASE,
)

_DOC_LABEL_RE = re.compile(
    r"(?:download|डाउनलोड|tor|terms\s+of\s+reference|rfp|eoi|rfq|boq|bill\s+of\s+quantities|"
    r"bid\s*doc(?:ument)?|tender\s*doc(?:ument)?|corrigendum|addendum|syllabus|पाठ्यक्रम|"
    r"application\s*form|दरखास्त\s*फारम|फारम|सूचना|बोलपत्र|शिलबन्दी|दरभाउपत्र|प्रस्ताव|notice\s*pdf)",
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
    low = url.lower()
    return any(
        h in low
        for h in (
            "drive.google.com/file",
            "drive.google.com/open",
            "docs.google.com/document",
            "docs.google.com/spreadsheets",
            "dropbox.com/s/",
            "onedrive.live.com",
        )
    )


def classify_doc_type(label: str, url: str, context: str = "") -> DocType:
    blob = f"{label} {url} {context}".lower()
    if "corrigendum" in blob or "संशोधन" in blob:
        return "corrigendum"
    if "addendum" in blob or "परिशिष्ट" in blob:
        return "addendum"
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
    if "application form" in blob or "दरखास्त फारम" in blob or "फारम" in blob:
        return "application_form"
    if _file_ext_from_url(url) == "pdf" or "notice" in blob or "सूचना" in blob:
        return "notice_pdf"
    return "other"


def _classify_link(
    label: str, url: str, context: str, classes: str, source_origin: str = ""
) -> tuple[LinkKind, DocType, str]:
    ext = _file_ext_from_url(url)
    if url.lower().startswith("mailto:"):
        return "email", "other", ""

    is_doc_url = bool(ext) or _is_drive_or_doc_host(url)
    is_download_action = (
        source_origin in ("html_data-download", "html_data-file", "html_iframe", "html_embed", "html_object")
        or bool(re.search(r"\b(?:download|डाउनलोड)\b", f"{label} {classes}", re.IGNORECASE))
        or any(seg in url.lower() for seg in ("/uploads/", "/files/", "/docs/", "/download"))
    )
    blob = f"{label} {classes} {context}".strip()

    if not _is_bare_homepage(url) and (is_doc_url or (is_download_action and _DOC_LABEL_RE.search(blob))):
        doc_type = classify_doc_type(label, url, context)
        return "document", doc_type, ext

    if _APPLY_LABEL_RE.search(blob) or any(
        p in url.lower() for p in ("/apply", "apply=", "form.gle", "forms.gle", "docs.google.com/forms")
    ):
        return "apply", "other", ext

    return "reference", "other", ext


def _parent_context(el: Tag) -> str:
    for parent in el.parents:
        if not isinstance(parent, Tag):
            continue
        if parent.name in ("section", "article", "tr", "li", "div"):
            heading = parent.find(["h1", "h2", "h3", "h4", "th", "strong"])
            if heading:
                return " ".join(heading.get_text(" ", strip=True).split())[:120]
    return ""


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
    r"(?:cookie|gdpr|consent|analytics|statcounter|navbar|site-header|site-footer|breadcrumb)",
    re.IGNORECASE,
)


def _strip_non_content_chrome(soup: BeautifulSoup, *, keep_card_apply_headers: bool = False) -> None:
    """Remove script, style, nav, footer, aside, global header, and cookie/analytics containers."""
    for tag in soup.find_all(["script", "style", "noscript", "svg", "nav", "footer", "aside"]):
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
            # Do not decompose <body> or <main> if an outer wrapper has a broad class
            if tag.name not in ("html", "body", "main", "article"):
                tag.decompose()


def extract_links_from_html(
    html: str,
    page_url: str,
    *,
    ocr_text: str = "",
) -> LinkHarvestResult:
    """
    Harvest all actionable apply, document, email, and reference links from raw HTML
    (and optionally OCR text) BEFORE HTML-to-text stripping.
    """
    soup = BeautifulSoup(html or "", "lxml")
    _strip_non_content_chrome(soup, keep_card_apply_headers=True)
    page_text = soup.get_text(" ", strip=True)
    combined_gate_blob = f"{page_text}\n{ocr_text}"
    page_access_note = (
        "Portal/document may require login or session on the official site."
        if _LOGIN_GATE_RE.search(combined_gate_blob)
        else ""
    )

    raw_candidates: list[tuple[str, str, str, str, str]] = []
    # Tuple: (label, raw_url, source_origin, classes, context)

    # 1. Standard <a href="...">
    for a in soup.find_all("a", href=True):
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

    # 2. Button / JS attributes (data-href, data-url, data-download, onclick)
    for el in soup.find_all(True):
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

    # 3. <form action="...">
    for form in soup.find_all("form", action=True):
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

    # 4. <iframe src>, <embed src>, <object data>
    for tag_name, attr in (("iframe", "src"), ("embed", "src"), ("object", "data")):
        for el in soup.find_all(tag_name):
            val = (el.get(attr) or "").strip()
            if val:
                title = (el.get("title") or "").strip() or "Embedded Notice Document"
                raw_candidates.append((title, val, f"html_{tag_name}", "", _parent_context(el)))

    # 5. Plain-text URLs & emails in body + repaired OCR text
    repaired_ocr = repair_ocr_wrapped_urls(ocr_text)
    plain_blob = f"{page_text}\n{repaired_ocr}"
    for m in _PLAIN_URL_RE.finditer(plain_blob):
        raw_url = m.group(0).rstrip(".,;)]")
        origin = "ocr_text" if repaired_ocr and raw_url in repaired_ocr else "body_text"
        raw_candidates.append(("Official Link", raw_url, origin, "", ""))

    emails: list[str] = []
    for em in _EMAIL_RE.findall(plain_blob):
        low_em = em.lower()
        if low_em not in emails and not low_em.endswith((".png", ".jpg", ".webp")):
            emails.append(low_em)

    # Resolve, filter, deduplicate, and classify
    seen_urls: set[str] = set()
    harvested: list[HarvestedLink] = []
    for label, raw_url, origin, classes, ctx in raw_candidates:
        if _NOISE_LABEL_RE.match(label.strip()):
            continue
        if raw_url.lower().startswith("mailto:"):
            resolved = raw_url.strip()
        else:
            resolved = _unwrap_redirect(urljoin(page_url, raw_url))
        if _is_noise_url(resolved, page_url):
            continue
        norm_key = resolved.rstrip("/")
        if norm_key in seen_urls:
            continue
        seen_urls.add(norm_key)

        kind, doc_type, ext = _classify_link(label, resolved, ctx, classes, origin)
        link_id = f"L{len(harvested) + 1}"
        harvested.append(
            HarvestedLink(
                id=link_id,
                label=label[:120],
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

    # If login-gated portal (e.g. e-GP) and no explicit apply/doc link was harvested,
    # record the exact portal notice URL as a source link with access_note so it's never blank.
    if page_access_note and not apply_links and not doc_links and page_url:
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
        apply_url=apply_links[0].url if apply_links else "",
        document_links=doc_links,
        reference_links=ref_links,
        emails=emails[:5],
        access_note=page_access_note,
    )

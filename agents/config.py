"""Shared configuration, Pydantic schemas, URL/hash normalization, and Firestore REST client."""

from __future__ import annotations

import hashlib
import json
import os
import re
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Literal, Optional
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

import httpx
from dotenv import load_dotenv
from pydantic import BaseModel, Field

AGENTS_DIR = Path(__file__).resolve().parent
REPO_ROOT = AGENTS_DIR.parent
OUTPUT_DIR = AGENTS_DIR / "output"
CARDS_DIR = OUTPUT_DIR / "cards"
COVERS_DIR = OUTPUT_DIR / "covers"
LOGOS_DIR = OUTPUT_DIR / "logos"

# Load agents/.env if present
load_dotenv(AGENTS_DIR / ".env")

NEPAL_TZ = timezone(timedelta(hours=5, minutes=45))

# JobsGhar brand palette (synced with AGENTS.md)
BRAND_PRIMARY = "#2F73BF"
BRAND_DARK = "#1E4E8C"
BRAND_TINT = "#EAF3FC"
BRAND_TINT_BORDER = "#DCEBFA"
BRAND_ACCENT = "#F5A623"
BRAND_TEXT = "#1F2A37"
BRAND_MUTED = "#5B6B7E"


def _load_firebase_applet_config() -> dict[str, Any]:
    cfg_path = REPO_ROOT / "firebase-applet-config.json"
    if cfg_path.exists():
        try:
            return json.loads(cfg_path.read_text(encoding="utf-8"))
        except Exception:
            return {}
    return {}


_APPLET_CFG = _load_firebase_applet_config()

DEFAULT_PROJECT_ID = (
    os.getenv("FIREBASE_PROJECT_ID")
    or str(_APPLET_CFG.get("projectId") or "abstract-design-7wx5p")
).strip()
DEFAULT_WEB_API_KEY = (
    os.getenv("FIREBASE_WEB_API_KEY")
    or str(_APPLET_CFG.get("apiKey") or "")
).strip()
DEFAULT_DATABASE_ID = (
    os.getenv("FIRESTORE_DATABASE_ID")
    or str(_APPLET_CFG.get("firestoreDatabaseId") or "(default)")
).strip()
DEFAULT_STORAGE_BUCKET = (
    os.getenv("FIREBASE_STORAGE_BUCKET")
    or str(_APPLET_CFG.get("storageBucket") or "abstract-design-7wx5p.firebasestorage.app")
).strip()


def is_social_cards_enabled() -> bool:
    """Social card rendering is disabled by default unless ENABLE_SOCIAL_CARDS=true."""
    return os.getenv("ENABLE_SOCIAL_CARDS", "false").strip().lower() in ("1", "true", "yes", "on")


def today_nepal_ad() -> date:
    """Return today's date in Asia/Kathmandu (+05:45)."""
    return datetime.now(NEPAL_TZ).date()


def today_nepal_iso() -> str:
    return today_nepal_ad().isoformat()


_TRACKING_PARAM_PREFIXES = ("utm_", "fbclid", "gclid", "mc_", "yclid", "_ga", "ref", "source", "trk")


def normalize_url(url: str) -> str:
    """Normalize a URL by stripping tracking query params, fragments, and trailing slashes."""
    raw = (url or "").strip()
    if not raw:
        return ""
    try:
        parsed = urlparse(raw)
    except Exception:
        return raw
    if not parsed.scheme or not parsed.netloc:
        return raw.rstrip("/")
    scheme = parsed.scheme.lower()
    netloc = parsed.netloc.lower()
    path = re.sub(r"/{2,}", "/", parsed.path or "").rstrip("/")
    kept_params = [
        (k, v)
        for k, v in parse_qsl(parsed.query, keep_blank_values=False)
        if not any(k.lower().startswith(p) for p in _TRACKING_PARAM_PREFIXES)
    ]
    kept_params.sort()
    query = urlencode(kept_params)
    return urlunparse((scheme, netloc, path, "", query, ""))


def normalize_for_hash(value: str) -> str:
    return re.sub(r"\s+", " ", (value or "").strip().lower())


def compute_dedupe_hash(title: str, organization: str, deadline_ad: str) -> str:
    """SHA-256 hash of normalized (title + organization + deadline)."""
    raw = "|".join(
        [
            normalize_for_hash(title),
            normalize_for_hash(organization),
            normalize_for_hash(deadline_ad),
        ]
    )
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def compute_canonical_doc_id(
    source_url: str,
    title: str,
    organization: str,
    deadline_ad: str,
) -> str:
    """
    Deterministic 64-char SHA-256 Firestore document ID from normalized
    (source_domain + normalized_url) when a specific listing URL exists, or
    (title + organization + deadline) for editorial/blog topics.
    """
    norm_url = normalize_url(source_url)
    parsed = urlparse(norm_url) if norm_url else None
    domain = (parsed.netloc.lower().replace("www.", "") if parsed else "").strip()
    # Editorial blog topics share jobsghar.com/resume-builder; key those by title/org/deadline.
    if domain and domain != "jobsghar.com" and parsed and parsed.path.strip("/"):
        return hashlib.sha256(f"{domain}|{norm_url}".encode("utf-8")).hexdigest()
    return compute_dedupe_hash(title, organization, deadline_ad)


GENERIC_ORGS = {"", "nepal employer", "unknown", "n/a", "employer"}
_ORG_NOISE = re.compile(r"\b(pvt|private|ltd|limited|co|company|inc|p)\b")


def compute_loose_hash(title: str, organization: str) -> str:
    """
    Deadline-independent key for CROSS-PORTAL duplicate detection. The same vacancy is often posted on
    MeroJob and JobsNepal with a different deadline text or 'Pvt. Ltd.' vs 'Private Limited'.
    Returns "" for generic/unknown organizations (all 'Nepal Employer' jobs would collide otherwise).
    """
    org_raw = re.sub(r"[^a-z0-9]+", " ", (organization or "").lower())
    org = " ".join(_ORG_NOISE.sub(" ", org_raw).split())
    if org in GENERIC_ORGS:
        return ""
    t = " ".join(re.sub(r"[^a-z0-9]+", " ", (title or "").lower()).split())
    if len(t) < 4:
        return ""
    return "loose:" + hashlib.sha256(f"{t}|{org}".encode("utf-8")).hexdigest()


def slugify(text: str, max_len: int = 80) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", (text or "").lower().strip()).strip("-")
    slug = slug[:max_len].strip("-")
    return slug if len(slug) >= 3 else f"notice-{int(datetime.now().timestamp())}"


def bs_to_ad_iso(bs_date_str: str) -> Optional[str]:
    """Convert YYYY-MM-DD Nepali BS date string to ISO AD date if nepali_datetime is installed."""
    m = re.match(r"^\s*(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\s*$", bs_date_str or "")
    if not m:
        return None
    try:
        import nepali_datetime  # type: ignore

        y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
        ad_dt = nepali_datetime.date(y, mo, d).to_datetime_date()
        return ad_dt.isoformat()
    except Exception:
        return None


def ad_to_bs_iso(ad_date_str: str) -> Optional[str]:
    """Convert YYYY-MM-DD AD ISO date string to YYYY-MM-DD Nepali BS date if nepali_datetime is installed."""
    m = re.match(r"^\s*(20\d{2})-(\d{2})-(\d{2})\s*$", (ad_date_str or "").strip())
    if not m:
        return None
    try:
        import nepali_datetime  # type: ignore

        ad_dt = date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        bs_dt = nepali_datetime.date.from_datetime_date(ad_dt)
        return f"{bs_dt.year:04d}-{bs_dt.month:02d}-{bs_dt.day:02d}"
    except Exception:
        return None


# Synced with src/lib/draftStore.ts & src/types/portal.ts (77 official Nepal districts + major cities)
_CITY_TO_DISTRICT: dict[str, str] = {
    "kathmandu": "Kathmandu", "lalitpur": "Lalitpur", "patan": "Lalitpur", "pulchowk": "Lalitpur",
    "jawalakhel": "Lalitpur", "jawlakhel": "Lalitpur", "kupondole": "Lalitpur", "bhaktapur": "Bhaktapur",
    "thimi": "Bhaktapur", "pokhara": "Kaski", "lekhnath": "Kaski", "kaski": "Kaski",
    "biratnagar": "Morang", "morang": "Morang", "dhangadhi": "Kailali", "attariya": "Kailali",
    "tikapur": "Kailali", "kailali": "Kailali", "birendranagar": "Surkhet", "surkhet": "Surkhet",
    "butwal": "Rupandehi", "bhairahawa": "Rupandehi", "tilottama": "Rupandehi", "rupandehi": "Rupandehi",
    "nepalgunj": "Banke", "kohalpur": "Banke", "banke": "Banke", "itahari": "Sunsari",
    "dharan": "Sunsari", "sunsari": "Sunsari", "bharatpur": "Chitwan", "narayangadh": "Chitwan",
    "narayangarh": "Chitwan", "ratnanagar": "Chitwan", "chitwan": "Chitwan",
    "janakpur": "Dhanusha", "janakpurdham": "Dhanusha", "dhanusha": "Dhanusha",
    "birgunj": "Parsa", "parsa": "Parsa", "hetauda": "Makwanpur", "makwanpur": "Makwanpur",
    "damak": "Jhapa", "birtamod": "Jhapa", "birtamode": "Jhapa", "bhadrapur": "Jhapa", "jhapa": "Jhapa",
    "tulsipur": "Dang", "ghorahi": "Dang", "dang": "Dang", "banepa": "Kavrepalanchok",
    "dhulikhel": "Kavrepalanchok", "kavre": "Kavrepalanchok", "mahendranagar": "Kanchanpur",
    "kanchanpur": "Kanchanpur", "rajbiraj": "Saptari", "lahan": "Siraha", "gaighat": "Udayapur",
    "tansen": "Palpa", "palpa": "Palpa", "gorkha": "Gorkha", "ilam": "Ilam", "dhankuta": "Dhankuta",
    "baglung": "Baglung", "tanahun": "Tanahun", "damauli": "Tanahun", "lamjung": "Lamjung",
    "syangja": "Syangja", "nawalpur": "Nawalparasi East", "nawalparasi": "Nawalparasi West",
    "kapilvastu": "Kapilvastu", "bara": "Bara", "simara": "Bara", "rautahat": "Rautahat",
    "sarlahi": "Sarlahi", "mahottari": "Mahottari", "bardibas": "Mahottari", "nuwakot": "Nuwakot",
    "sindhupalchok": "Sindhupalchok", "dolakha": "Dolakha", "sindhuli": "Sindhuli",
    "jumla": "Jumla", "dailekh": "Dailekh", "pyuthan": "Pyuthan", "gulmi": "Gulmi",
    "arghakhanchi": "Arghakhanchi", "myagdi": "Myagdi", "parbat": "Parbat", "mustang": "Mustang",
    "rukum east": "Rukum East", "eastern rukum": "Rukum East", "rukum purba": "Rukum East",
    "rukum west": "Rukum West", "western rukum": "Rukum West", "rukum": "Rukum East",
    "nawalparasi east": "Nawalparasi East", "nawalparasi west": "Nawalparasi West",
    "achham": "Achham", "baitadi": "Baitadi", "bajhang": "Bajhang", "bajura": "Bajura",
    "bardiya": "Bardiya", "gulariya": "Bardiya", "bhojpur": "Bhojpur",
    "dadeldhura": "Dadeldhura", "darchula": "Darchula", "dhading": "Dhading",
    "dolpa": "Dolpa", "doti": "Doti", "dipayal": "Doti", "gularia": "Bardiya",
    "humla": "Humla", "simikot": "Humla", "jajarkot": "Jajarkot", "kalikot": "Kalikot",
    "khotang": "Khotang", "diktel": "Khotang", "manang": "Manang", "mugu": "Mugu",
    "okhaldhunga": "Okhaldhunga", "panchthar": "Panchthar", "phidim": "Panchthar",
    "rasuwa": "Rasuwa", "dhunche": "Rasuwa", "rolpa": "Rolpa", "liwang": "Rolpa",
    "salyan": "Salyan", "sankhuwasabha": "Sankhuwasabha", "khandbari": "Sankhuwasabha",
    "solukhumbu": "Solukhumbu", "salleri": "Solukhumbu", "taplejung": "Taplejung",
    "terhathum": "Terhathum", "myanglung": "Terhathum", "ramechhap": "Ramechhap",
    "manthali": "Ramechhap", "saptari": "Saptari", "siraha": "Siraha", "udayapur": "Udayapur",
    "nationwide": "Nepal", "all nepal": "Nepal", "remote": "Nepal", "nepal": "Nepal",
}

_SORTED_LOCATION_KEYS: tuple[str, ...] = tuple(
    sorted(_CITY_TO_DISTRICT.keys(), key=len, reverse=True)
)


def normalize_nepal_location(loc: str, default: str = "Kathmandu") -> str:
    """Normalize a Nepal city/address string to its official district name (or `default`)."""
    cleaned = (loc or "").strip()
    if not cleaned:
        return default
    lower = cleaned.lower()
    if lower in _CITY_TO_DISTRICT:
        return _CITY_TO_DISTRICT[lower]
    for city in _SORTED_LOCATION_KEYS:
        if re.search(rf"\b{re.escape(city)}\b", lower):
            return _CITY_TO_DISTRICT[city]
    return default


def extract_tender_location(
    explicit_loc: str = "",
    title: str = "",
    entity: str = "",
) -> tuple[str, bool]:
    """
    Resolve tender location without ever defaulting to Kathmandu.
    Order:
      1. Explicit location/district field from the e-GP project page.
      2. District/municipality named in the title or public entity name.
      3. 'Nepal' (with is_explicit=False so caller can add 'location not stated').
    """
    exp = (explicit_loc or "").strip()
    if exp:
        norm = normalize_nepal_location(exp, default="")
        if norm and norm != "Nepal":
            return norm, True
        if norm == "Nepal" and exp.lower() in ("nepal", "nationwide", "all nepal"):
            return "Nepal", True

    for probe in (title or "", entity or ""):
        low = probe.lower()
        if not low:
            continue
        for city in _SORTED_LOCATION_KEYS:
            dist = _CITY_TO_DISTRICT[city]
            if dist == "Nepal":
                continue
            if re.search(rf"\b{re.escape(city)}\b", low):
                return dist, True

    return "Nepal", False


# Synced with TenderSector in src/types/portal.ts
TENDER_SECTORS = (
    "Construction & Infrastructure",
    "IT & Telecom",
    "Health & Medical",
    "Consulting & Services",
    "Supply & Procurement",
    "Energy & Hydropower",
    "Education",
)


def normalize_tender_category(
    title: str,
    procurement_type: str = "",
    entity: str = "",
    body: str = "",
) -> str:
    """
    Map a tender to one of the 7 official TenderSector values in src/types/portal.ts.
    Uses e-GP procurement category (Goods/Works/Consultancy/Non-consultancy) + title/entity keywords.
    Never defaults to Construction & Infrastructure.
    """
    primary_probe = f"{title} {entity}".lower()
    proc_low = (procurement_type or "").strip().lower()
    full_probe = f"{primary_probe} {proc_low} {(body or '')[:600].lower()}"

    if re.search(
        r"\b(medicine|medicines|pharmacy|pharmaceutical|hospital|surgical|medical|health|clinic|diagnostic|vaccine|reagent|x-ray|dental)\b",
        primary_probe,
    ):
        return "Health & Medical"
    if re.search(
        r"\b(software|computer|laptop|server|network|telecom|ict|cctv|website|erp|hardware|printer|scanner|data\s*center|it\s+(?:equipment|system|services?))\b",
        primary_probe,
    ):
        return "IT & Telecom"
    if re.search(
        r"\b(hydropower|solar|transmission\s+line|substation|transformer|electricity|energy|micro-?hydro|grid)\b",
        primary_probe,
    ):
        return "Energy & Hydropower"
    if re.search(
        r"\b(school|college|university|campus|education|textbook|scholarship|academic)\b",
        primary_probe,
    ):
        return "Education"
    if re.search(
        r"\b(construction|road|bridge|building|ground|football|stadium|culvert|drainage|irrigation|water\s+supply|canal|retaining\s+wall|asphalt|blacktop|renovation|civil\s+works)\b",
        primary_probe,
    ):
        return "Construction & Infrastructure"
    if re.search(
        r"\b(consultancy|consulting|advisory|feasibility|audit|survey|dpr|eoi|security\s+service|cleaning\s+service|catering)\b",
        primary_probe,
    ):
        return "Consulting & Services"

    # Fall back to e-GP procurement category when title keywords are generic
    if "work" in proc_low:
        return "Construction & Infrastructure"
    if "consult" in proc_low or "service" in proc_low:
        return "Consulting & Services"
    if "good" in proc_low or "suppl" in proc_low:
        return "Supply & Procurement"
    if re.search(r"\b(medicine|pharmacy|hospital|surgical|medical)\b", full_probe):
        return "Health & Medical"
    return "Supply & Procurement"


IssuerType = Literal["private", "ngo", "ingo", "un", "bank", "government", "unknown"]
ApplyRouteType = Literal["direct", "portal", "none"]

_UN_DOMAINS = (
    "un.org", "undp.org", "unicef.org", "who.int", "ilo.org", "wfp.org",
    "unfpa.org", "unhcr.org", "fao.org", "unesco.org", "unops.org", "iom.int",
)


_ISSUER_LABEL_RE = re.compile(
    r"(?im)^\s*(public\s+entity|procuring\s+entity|issued\s+by|notice\s+from|issuing\s+organization)\s*[:\-]\s*([^\n]{1,120})"
)

_UN_ACRONYM_RE = re.compile(
    r"\b(?:UNDP|UNICEF|UNFPA|UNHCR|WFP|WHO|ILO|UNESCO|FAO|UNOPS|IOM)\b"
)
_UN_FULLNAME_RE = re.compile(
    r"\b(?:united\s+nations|world\s+health\s+organization|world\s+food\s+programme|"
    r"international\s+labour\s+organization|un\s+women)\b",
    re.I,
)
_GOV_NAME_RE = re.compile(
    r"\b(?:government\s+of(?:\s+nepal)?|nepal\s+government|provincial\s+government|"
    r"ministry|department\s+of|commission|municipality|rural\s+municipality|"
    r"metropolitan|sub-?metropolitan|province\s+office|provincial\s+office|"
    r"public\s+entity|district\s+(?:office|administration|hospital|court)|"
    r"government\s+(?:hospital|university|school|college)|tribhuvan\s+university|"
    r"nepal\s+police|nepal\s+army|armed\s+police|lok\s+sewa|ppmo|bolpatra)\b",
    re.I,
)
_PRIVATE_NAME_RE = re.compile(
    r"\b(?:pvt\.?\s*ltd\.?|private\s+limited|p\.?\s*ltd\.?|pvt\.?|limited|ltd\.?|"
    r"inc\.?|corp\.?|corporation|co\.?|company|group|industries|traders|"
    r"enterprises|suppliers|holdings|karkhana)\b",
    re.I,
)
_INGO_RE = re.compile(
    r"\b(?:heifer|caritas|adra|catholic\s+relief|crs\s+nepal|oxfam|care\s+nepal|"
    r"save\s+the\s+children|plan\s+international|world\s+vision|mercy\s+corps|"
    r"helvetas|snv|wateraid|actionaid|habitat\s+for\s+humanity|lutheran\s+world|"
    r"good\s+neighbors|international\s+ngo|ingo)\b",
    re.I,
)
_BANK_RE = re.compile(
    r"\b(?:bank|microfinance|laghubitta|finance\s+limited|insurance|remit|"
    r"securities|capital\s+limited)\b",
    re.I,
)
_NGO_RE = re.compile(
    r"\b(?:pace[\s-]*nepal|ngo|non[\s-]*governmental|samaj|sewa|foundation|"
    r"sangh|manch|welfare\s+society|red\s+cross\s+society|cooperative|sahakari)\b",
    re.I,
)


def _extract_issuer_text_signals(text: str) -> list[tuple[str, str]]:
    """Extract (label_key, value_up_to_120_chars) from explicit issuer labels in text."""
    if not text:
        return []
    out: list[tuple[str, str]] = []
    for m in _ISSUER_LABEL_RE.finditer(text[:2000]):
        out.append((m.group(1).strip().lower(), m.group(2).strip()[:120]))
    return out


def _first_heading_line(text: str) -> str:
    """Return the first non-empty line only if <= 120 chars; empty string otherwise."""
    for line in (text or "").splitlines():
        s = line.strip().lstrip("#").strip()
        if s:
            return s if len(s) <= 120 else ""
    return ""


def classify_issuer(name: str, domain: str = "", text: str = "") -> IssuerType:
    """
    Classify notice/job issuer in strict priority order:
      (a) .gov.np -> government; UN domain -> un
      (b) government keywords in issuer NAME -> government
      (c) clear private company marker in issuer NAME (with no gov keyword) -> private
      (d) bank / INGO / NGO / UN detection on NAME and DOMAIN
      (e) only when NAME is empty or unknown: explicit issuer LABELS (value <= 120 chars),
          or first heading line (<= 120 chars) ONLY when NAME is empty (gov/UN/INGO only).
    """
    dom = (domain or "").strip().lower()
    if "://" in dom:
        dom = (urlparse(dom).netloc or "").lower()
    dom = dom.split(":")[0]
    if dom.startswith("www."):
        dom = dom[4:]

    # (a) Domain checks
    if dom.endswith(".gov.np") or ".gov.np" in dom:
        return "government"
    if any(dom == u or dom.endswith("." + u) for u in _UN_DOMAINS):
        return "un"

    clean_name = (name or "").strip()
    name_dom = f"{clean_name} {dom}".strip()

    # (b) Government keywords in issuer NAME
    if clean_name and _GOV_NAME_RE.search(clean_name):
        return "government"

    # (c) Bank / INGO / NGO / UN on NAME and DOMAIN (before generic Limited/Pvt so 'Nabil Bank Limited' -> 'bank')
    if name_dom:
        if _UN_ACRONYM_RE.search(clean_name) or _UN_FULLNAME_RE.search(name_dom):
            return "un"
        if _INGO_RE.search(name_dom):
            return "ingo"
        if _BANK_RE.search(name_dom):
            return "bank"
        if _NGO_RE.search(name_dom) or dom.endswith(".org.np"):
            return "ngo"

    # (d) Clear private company marker in issuer NAME (no gov keyword in name -> body text never overrides)
    if clean_name and _PRIVATE_NAME_RE.search(clean_name):
        return "private"

    # (e) Only when name is empty or still unknown: explicit issuer labels in text
    for lbl_key, lbl_val in _extract_issuer_text_signals(text):
        if lbl_key in ("public entity", "procuring entity") or _GOV_NAME_RE.search(lbl_val):
            return "government"
        if _UN_ACRONYM_RE.search(lbl_val) or _UN_FULLNAME_RE.search(lbl_val):
            return "un"
        if _INGO_RE.search(lbl_val):
            return "ingo"
        if _BANK_RE.search(lbl_val):
            return "bank"
        if _NGO_RE.search(lbl_val):
            return "ngo"
        if _PRIVATE_NAME_RE.search(lbl_val):
            return "private"

    # First heading line ONLY when issuer name is empty, <= 120 chars, and ONLY for gov/UN/INGO
    if not clean_name:
        heading = _first_heading_line(text)
        if heading:
            if _GOV_NAME_RE.search(heading):
                return "government"
            if _UN_ACRONYM_RE.search(heading) or _UN_FULLNAME_RE.search(heading):
                return "un"
            if _INGO_RE.search(heading):
                return "ingo"

    return "unknown"


WorkType = Literal["consultancy", "services", "goods", "eoi_vendor", "civil_works", "other"]


def classify_work_type(title: str, text: str = "") -> WorkType:
    """
    Classify notice work type:
      consultancy | services | goods | eoi_vendor | civil_works | other.
    Consultancy for construction (e.g. design and supervision consultancy) -> 'consultancy', NOT 'civil_works'.
    Supply of construction materials/equipment -> 'goods', NOT 'civil_works'.
    """
    t = (title or "").strip()
    probe = f"{t}\n{(text or '')[:800]}".lower()
    t_low = t.lower()

    # 1. Consultancy (including design/supervision consultancy for construction projects)
    if re.search(
        r"\b(?:consultan(?:t|cy|cies)|consulting\s+(?:services?|firms?)|design\s+and\s+supervision|"
        r"feasibility\s+study|mid-?term\s+evaluation|baseline\s+(?:study|survey)|"
        r"endline\s+(?:study|survey)|technical\s+assistance|advisory\s+services?|dpr\s+preparation)\b",
        t_low,
    ) or re.search(r"\b(?:design\s+and\s+supervision\s+consultancy|consultancy\s+services)\b", probe):
        return "consultancy"

    # 2. EOI / vendor or consultant roster
    if re.search(
        r"\b(?:vendor\s+(?:listing|roster|empanelment|registration)|supplier\s+(?:listing|roster)|"
        r"consultant\s+roster|empanelment|roster\s+of\s+(?:vendors|suppliers|consultants)|"
        r"(?:eoi|expression\s+of\s+interest)\s+(?:for\s+)?(?:vendor|supplier|empanelment|listing))\b",
        probe,
    ):
        return "eoi_vendor"

    # 3. Goods supply (including construction materials/equipment)
    if re.search(
        r"\b(?:supply\s+(?:and\s+(?:delivery|installation)\s+)?of|procurement\s+of\s+(?:goods|equipment|materials)|"
        r"purchase\s+of|furniture|stationery|laptops?|computers?|vehicles?|medicines?|pharmacy|"
        r"construction\s+materials|solar\s+panels?|equipment)\b",
        t_low,
    ):
        return "goods"

    # 4. Civil works / construction (skipped by JobsGhar Business)
    if re.search(
        r"\b(?:construction\s+of|civil\s+works?|road\s+(?:upgrade|upgrading|construction|maintenance|blacktop)|"
        r"bridge\s+construction|building\s+construction|irrigation\s+(?:canal|scheme|works?)|"
        r"water\s+supply\s+(?:scheme|project|construction)|hydropower\s+civil|"
        r"(?:football|play)\s*ground|stadium\s+works?|culvert|retaining\s+wall|drainage\s+works?)\b",
        probe,
    ):
        return "civil_works"

    # 5. Services (non-consultancy / operational services)
    if re.search(
        r"\b(?:security\s+services?|cleaning\s+services?|catering|audit\s+services?|insurance\s+services?|"
        r"printing\s+services?|courier|event\s+management|transportation\s+services?|non-?consultancy|"
        r"maintenance\s+services?|it\s+services?)\b",
        probe,
    ):
        return "services"

    # Fallback on body goods/consultancy
    if re.search(r"\b(?:supply\s+of|delivery\s+of\s+goods)\b", probe):
        return "goods"
    if re.search(r"\b(?:consultancy|consultant)\b", probe):
        return "consultancy"

    return "other"


def classify_apply_route(
    *,
    apply_url: str = "",
    application_email: str = "",
    contact_phone: str = "",
    apply_via_portal: bool = False,
    how_to_apply: str = "",
    text: str = "",
) -> tuple[ApplyRouteType, int]:
    """
    Classify application route and priority rank:
      - 'direct' (rank 1): email, phone, external form, employer's site, postal/physical submission
      - 'portal' (rank 2): must apply through another job portal (apply_via_portal=True)
      - 'none'   (rank 3): no apply route found
    """
    if apply_via_portal:
        return "portal", 2
    if (application_email or "").strip() or (contact_phone or "").strip():
        return "direct", 1
    if (apply_url or "").strip():
        return "direct", 1
    probe = f"{how_to_apply or ''} {(text or '')[:1200]}".lower()
    if re.search(
        r"\b(?:submit\s+(?:your|the|bid|proposal|quotation|eoi|rfq|application)\s+(?:to|at|via)|"
        r"send\s+(?:your\s+)?(?:cv|resume|application|proposal|quotation)|"
        r"postal\s+address|drop\s+(?:at|in)|sealed\s+(?:envelope|quotation)\s+at|"
        r"office\s+address|walk[\s-]*in)\b",
        probe,
    ):
        return "direct", 1
    return "none", 3


JOB_CATEGORIES = (
    "IT", "Banking & Finance", "Education", "Health", "NGO/INGO",
    "Engineering", "Sales & Marketing", "Hospitality", "Government",
    "Skilled & Field", "Other",
)
JOB_TYPES = ("Full-time", "Part-time", "Contract", "Internship", "Remote")
EXPERIENCE_LEVELS = ("Entry Level", "Mid Level", "Senior Level", "Executive", "Not specified")
BLOG_CATEGORIES = (
    "CV & Cover Letter",
    "Interview Tips",
    "Career Advice",
    "Job Search Safety",
    "Tenders & e-GP",
)


def sanitize_contact_phone(raw: str) -> str:
    """Return trimmed phone string (7-20 chars, digits/spaces/+/- only, >=7 digits) or ''."""
    cleaned = " ".join((raw or "").strip().split())
    if not cleaned or len(cleaned) < 7 or len(cleaned) > 20:
        return ""
    if not re.match(r"^[0-9+\-\s]+$", cleaned):
        return ""
    digits = re.sub(r"\D", "", cleaned)
    if len(digits) < 7:
        return ""
    return cleaned


def normalize_blog_category(cat: str) -> str:
    """Map raw blog category to one of JobsGhar's 5 official BLOG_CATEGORIES."""
    raw = (cat or "").strip()
    lower = raw.lower()
    for official in BLOG_CATEGORIES:
        if official.lower() == lower:
            return official
    if re.search(r"cv|resume|bio-?data|cover letter", lower):
        return "CV & Cover Letter"
    if re.search(r"interview|exam|viva|lok sewa|syllabus", lower):
        return "Interview Tips"
    if re.search(r"scam|safe|fraud|verify", lower):
        return "Job Search Safety"
    if re.search(r"tender|bolpatra|e-?gp|ppmo|bid", lower):
        return "Tenders & e-GP"
    return "Career Advice"


_SKILLED_FIELD_RE = re.compile(
    r"\b(?:driver|rider|delivery|security\s+guard|guard|cook|kitchen\s+helper|"
    r"helper|cleaner|sweeper|electrician|plumber|mechanic|carpenter|mason|"
    r"welder|tailor|waiter|peon|office\s+boy|operator|labour|labor|warehouse|"
    r"factory)\b|ड्राइभर|सुरक्षा\s*गार्ड|कुक|सहायक|इलेक्ट्रिसियन|प्लम्बर",
    re.I,
)


def normalize_job_category(cat: str, text_hint: str = "") -> str:
    """Map raw category or job text to one of JobsGhar's 11 official JobCategory values."""
    raw = (cat or "").strip()
    for official in JOB_CATEGORIES:
        if official != "Other" and raw.lower() == official.lower():
            return official
    probe = f"{raw} {text_hint}".lower()
    if re.search(r"\b(software|developer|react|node|python|java|php|qa|devops|cyber|it\b|web|data|cloud|network|ui/ux)\b", probe):
        return "IT"
    if re.search(r"\b(bank|finance|accounts?|accountant|audit|microfinance|insurance|credit|teller|tax|vat|tds|tally|chartered)\b", probe):
        return "Banking & Finance"
    if re.search(r"\b(teach|school|college|university|academic|principal|lecturer|pedagog|education|faculty)\b", probe):
        return "Education"
    if re.search(r"\b(health|medical|nurs|doctor|pharma|hospital|clinic|lab\b|ha\b|anm\b|cma\b|public health)\b", probe):
        return "Health"
    if re.search(r"\b(ngo|ingo|un\b|undp|unicef|helvetas|oxfam|care nepal|meal\b|humanitarian|development project)\b", probe):
        return "NGO/INGO"
    if re.search(r"\b(civil|electrical|mechanical|hydropower|architect|surveyor|sub-engineer|autocad|engineer)\b", probe):
        return "Engineering"
    if re.search(r"\b(sales|marketing|seo|social media|brand|business development|digital growth|merchandising)\b", probe):
        return "Sales & Marketing"
    if re.search(r"\b(hotel|chef|hospitality|restaurant|tour|travel|ticketing|housekeeping|front desk)\b", probe):
        return "Hospitality"
    if re.search(r"\b(government|lok sewa|psc\b|ministry|municipality|gaunpalika|public service|civil service)\b", probe):
        return "Government"
    if _SKILLED_FIELD_RE.search(probe):
        return "Skilled & Field"
    return "Other"


def normalize_job_type(raw: str) -> str:
    low = (raw or "").strip().lower()
    if "remote" in low or "work from home" in low or "wfh" in low:
        return "Remote"
    if "intern" in low or "trainee" in low:
        return "Internship"
    if "part" in low:
        return "Part-time"
    if "contract" in low or "temp" in low or "project" in low or "consult" in low:
        return "Contract"
    return "Full-time"


_YEARS_RE = re.compile(r"\b(\d{1,2})\s*(?:\+|-\s*\d+|\s*to\s*\d+)?\s*(?:years?|yrs?)\b", re.I)


def normalize_experience_level(raw: str, title: str = "", years_text: str = "") -> str:
    """Decide experience level strictly from explicit level/title and required years (never arbitrary page text)."""
    role_probe = f"{raw} {title}".lower()
    if re.search(
        r"\b(ceo|cfo|cto|coo|chief\s+executive|executive\s+director|managing\s+director|"
        r"country\s+director|director|vice\s+president|vp\b|head\s+of|general\s+manager|c-level)\b",
        role_probe,
    ):
        return "Executive"
    if re.search(r"\b(senior|sr\.?|lead|principal|manager|chief)\b", role_probe):
        return "Senior Level"
    if re.search(r"\b(entry|fresher|junior|jr\.?|intern|trainee|assistant\s+trainee)\b", role_probe):
        return "Entry Level"

    # Check required years from explicit experience field / years snippet
    years_probe = f"{raw} {years_text}".lower()
    m_yr = _YEARS_RE.search(years_probe)
    if m_yr:
        yrs = int(m_yr.group(1))
        if yrs >= 5:
            return "Senior Level"
        if yrs >= 2:
            return "Mid Level"
        return "Entry Level"

    if re.search(r"\b(mid|intermediate|officer|coordinator|specialist|engineer|accountant|executive)\b", role_probe):
        return "Mid Level"
    return "Not specified"


# Curated Nepal job-market skills aligned with src/lib/skillDictionary.ts for accurate CV matching
_SKILL_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("Accounting", re.compile(r"\b(accounting|accountant|accounts)\b", re.I)),
    ("Tally", re.compile(r"\b(tally|tally\s*prime|tally\s*erp)\b", re.I)),
    ("QuickBooks", re.compile(r"\bquick\s*books\b", re.I)),
    ("VAT", re.compile(r"\b(vat|value\s+added\s+tax)\b", re.I)),
    ("TDS", re.compile(r"\b(tds|e-tds)\b", re.I)),
    ("IRD Compliance", re.compile(r"\b(ird|inland\s+revenue|tax\s+clearance)\b", re.I)),
    ("NFRS / NAS", re.compile(r"\b(nfrs|ifrs)\b", re.I)),
    ("Audit", re.compile(r"\b(audit|auditing|auditor)\b", re.I)),
    ("Payroll", re.compile(r"\b(payroll|ssf|provident\s+fund)\b", re.I)),
    ("Financial Reporting", re.compile(r"\b(financial\s+reporting|financial\s+statements|balance\s+sheet)\b", re.I)),
    ("KYC", re.compile(r"\b(kyc|know\s+your\s+customer)\b", re.I)),
    ("AML / CFT", re.compile(r"\b(aml|cft|anti\s+money\s+laundering)\b", re.I)),
    ("Credit Analysis", re.compile(r"\b(credit\s+analysis|credit\s+appraisal|loan\s+appraisal)\b", re.I)),
    ("NRB Directives", re.compile(r"\b(nrb|nepal\s+rastra\s+bank)\b", re.I)),
    ("React", re.compile(r"\b(react|reactjs|react\.js)\b", re.I)),
    ("Next.js", re.compile(r"\b(next\.js|nextjs)\b", re.I)),
    ("TypeScript", re.compile(r"\btypescript\b", re.I)),
    ("JavaScript", re.compile(r"\bjavascript\b", re.I)),
    ("Node.js", re.compile(r"\b(node\.js|nodejs|express\.js|nestjs)\b", re.I)),
    ("Python", re.compile(r"\b(python|django|flask|fastapi)\b", re.I)),
    ("Java", re.compile(r"\b(java|spring\s*boot)\b", re.I)),
    ("PHP", re.compile(r"\bphp\b", re.I)),
    ("Laravel", re.compile(r"\blaravel\b", re.I)),
    ("SQL", re.compile(r"\b(sql|mysql|postgresql|postgres|mssql|oracle)\b", re.I)),
    ("QA / Testing", re.compile(r"\b(qa|quality\s+assurance|selenium|cypress|playwright|automation\s+testing)\b", re.I)),
    ("DevOps / Cloud", re.compile(r"\b(devops|aws|azure|gcp|docker|kubernetes|ci/cd)\b", re.I)),
    ("SEO", re.compile(r"\b(seo|search\s+engine\s+optimization)\b", re.I)),
    ("Digital Marketing", re.compile(r"\b(digital\s+marketing|social\s+media|meta\s+ads|google\s+ads|performance\s+marketing)\b", re.I)),
    ("MS Excel", re.compile(r"\b(ms\s+excel|microsoft\s+excel|excel)\b", re.I)),
    ("MS Office", re.compile(r"\b(ms\s+office|microsoft\s+office|ms\s+word|powerpoint)\b", re.I)),
    ("MEAL", re.compile(r"\b(meal|m&e|monitoring\s+and\s+evaluation)\b", re.I)),
    ("Project Management", re.compile(r"\b(project\s+management|project\s+coordinator|scrum\s+master|agile)\b", re.I)),
    ("Proposal Writing", re.compile(r"\b(proposal\s+writing|donor\s+reporting|grant\s+writing)\b", re.I)),
    ("Nursing", re.compile(r"\b(nursing|staff\s+nurse|pcl\s+nursing|bn\b|bsc\s+nursing)\b", re.I)),
    ("AutoCAD", re.compile(r"\b(autocad|civil\s+3d|etabs|sap2000)\b", re.I)),
    ("Site Supervision", re.compile(r"\b(site\s+supervision|construction\s+supervision|boq|estimating)\b", re.I)),
    ("Sales", re.compile(r"\b(sales|business\s+development|client\s+acquisition|b2b)\b", re.I)),
    ("Customer Service", re.compile(r"\b(customer\s+service|front\s+desk|receptionist|client\s+relations)\b", re.I)),
    ("Teaching", re.compile(r"\b(teaching|lesson\s+planning|classroom\s+management|curriculum)\b", re.I)),
    ("Communication", re.compile(r"\b(communication\s+skills|written\s+and\s+verbal|presentation\s+skills)\b", re.I)),
    ("Nepali & English", re.compile(r"\b(nepali\s+and\s+english|english\s+and\s+nepali|bilingual)\b", re.I)),
]


def extract_dictionary_skills(text: str, limit: int = 12) -> list[str]:
    """Extract skill labels aligned with src/lib/skillDictionary.ts in deterministic order."""
    if not text:
        return []
    found: list[str] = []
    for label, pattern in _SKILL_PATTERNS:
        if pattern.search(text):
            found.append(label)
            if len(found) >= limit:
                break
    return found


class ScoutItem(BaseModel):
    """Raw notice discovered by scout.py (including full listing detail-page text)."""

    type: Literal["job", "tender", "blog"]
    title: str
    organization: str
    location: str = "Kathmandu"
    category: str = "Other"
    source_id: str = ""
    source_url: str
    source_name: str
    source_trusted: bool = False
    raw_text: str = ""
    about_org_raw: str = ""
    job_type: str = "Full-time"
    experience_level: str = "Mid Level"
    education: str = ""
    vacancy_count: str = ""
    gender: str = ""
    experience_years: str = ""
    salary: str = ""
    notice_number: str = ""
    estimated_budget: str = ""
    posted_at: str = ""
    deadline_ad: str = ""
    deadline_bs: Optional[str] = None
    contact_phone: str = ""
    keywords_hint: list[str] = Field(default_factory=list)
    blog_reader: str = ""
    reference_urls: list[str] = Field(default_factory=list)
    fetched_sources: list[dict[str, str]] = Field(default_factory=list)
    detail_fetched: bool = False
    source_text_truncated: bool = False
    logo_hint: str = ""
    org_is_site_owner: bool = False
    apply_url: str = ""
    apply_via_portal: bool = False
    document_links: list[dict[str, Any]] = Field(default_factory=list)
    reference_links: list[dict[str, Any]] = Field(default_factory=list)
    harvested_links: list[dict[str, Any]] = Field(default_factory=list)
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


class SourceRunStat(BaseModel):
    """Per-source execution telemetry stored in Firestore `agent_source_stats/{source_id}`."""

    source_id: str
    name: str
    tier: int
    type: str
    url: str
    enabled: bool = True
    http_status: int = 0
    response_bytes: int = 0
    raw_links: int = 0
    links_found: int = 0
    skipped_old: int = 0
    no_posted_date: int = 0
    drafts_created: int = 0
    discovery_method: str = "html"
    last_run_at: str = ""
    last_error: Optional[str] = None
    debug_samples: list[str] = Field(default_factory=list)


class DraftDocument(BaseModel):
    """Unified Firestore `drafts/{doc_id}` document schema aligned with firestore.rules."""

    type: Literal["job", "tender", "blog"]
    status: Literal["pending", "draft", "approved", "rejected"] = "pending"
    confidence_score: Literal["green", "yellow", "red"] = "yellow"
    confidence_notes: list[str] = Field(default_factory=list)
    source_url: str
    source_name: str
    dedupe_hash: str

    title: str
    organization: str
    location: str
    category: str
    posted_at: Optional[str] = None
    first_seen_at: Optional[str] = None
    deadline_ad: str = ""
    deadline_bs: Optional[str] = None
    summary_en: str
    summary_np: str = ""
    requirements: list[str] = Field(default_factory=list)
    requirements_text: Optional[str] = None
    about_company: Optional[str] = None
    job_type: Optional[str] = None
    experience_level: Optional[str] = None
    education: Optional[str] = None
    vacancy_count: Optional[str] = None
    gender: Optional[str] = None
    experience_years: Optional[str] = None
    skills: Optional[list[str]] = Field(default_factory=list)
    salary: Optional[str] = None
    notice_number: Optional[str] = None
    estimated_budget: Optional[str] = None
    how_to_apply: str = ""

    # Backward-compatible extraction & attribution fields
    apply_url: Optional[str] = None
    apply_via_portal: bool = False
    document_links: list[dict[str, Any]] = Field(default_factory=list)
    reference_links: list[dict[str, Any]] = Field(default_factory=list)
    reference_number: Optional[str] = None
    notice_subtype: Optional[str] = None
    application_email: Optional[str] = None
    closing_time: Optional[str] = None
    issuing_organization: Optional[str] = None
    issuer_type: Optional[str] = None
    work_type: Optional[str] = None
    apply_route: str = "none"
    priority_rank: int = 3
    access_note: Optional[str] = None
    missing_apply_url: bool = False
    missing_docs: bool = False
    missing_ref_no: bool = False
    ocr_low_confidence: bool = False

    seo_title: str
    meta_description: str
    slug: str
    keywords: list[str] = Field(default_factory=list)

    logo_url: Optional[str] = None
    cover_image_url: Optional[str] = None
    social_card_url: Optional[str] = None
    social_caption_fb: str = ""
    social_caption_tg: str = ""


# ---------------------------------------------------------------------------
# Firebase Identity Toolkit REST Auth + Firestore v1 REST Client (no service account)
# ---------------------------------------------------------------------------

def _to_firestore_value(value: Any) -> dict[str, Any]:
    if value is None:
        return {"nullValue": None}
    if isinstance(value, bool):
        return {"booleanValue": value}
    if isinstance(value, int):
        return {"integerValue": str(value)}
    if isinstance(value, float):
        return {"doubleValue": value}
    if isinstance(value, str):
        return {"stringValue": value}
    if isinstance(value, list):
        return {"arrayValue": {"values": [_to_firestore_value(v) for v in value]}}
    if isinstance(value, dict):
        return {"mapValue": {"fields": {str(k): _to_firestore_value(v) for k, v in value.items()}}}
    return {"stringValue": str(value)}


def _from_firestore_value(val: dict[str, Any]) -> Any:
    if not isinstance(val, dict):
        return val
    if "stringValue" in val:
        return val["stringValue"]
    if "integerValue" in val:
        try:
            return int(val["integerValue"])
        except Exception:
            return val["integerValue"]
    if "doubleValue" in val:
        return float(val["doubleValue"])
    if "booleanValue" in val:
        return bool(val["booleanValue"])
    if "nullValue" in val:
        return None
    if "timestampValue" in val:
        return val["timestampValue"]
    if "arrayValue" in val:
        return [_from_firestore_value(v) for v in val["arrayValue"].get("values", [])]
    if "mapValue" in val:
        return {k: _from_firestore_value(v) for k, v in val["mapValue"].get("fields", {}).items()}
    return None


def _decode_firestore_doc(doc_json: dict[str, Any]) -> tuple[str, dict[str, Any]]:
    name = str(doc_json.get("name", ""))
    doc_id = name.rsplit("/", 1)[-1] if "/" in name else name
    fields = doc_json.get("fields") or {}
    return doc_id, {k: _from_firestore_value(v) for k, v in fields.items()}


class FirestoreRestClient:
    """
    Lightweight Firestore v1 REST API client authenticated via Firebase Identity Toolkit
    Email/Password sign-in (no Firebase Service Account required).
    Automatically refreshes the ID token via securetoken.googleapis.com if a run exceeds 50 min.
    """

    TOKEN_REFRESH_SECONDS = 50 * 60

    def __init__(
        self,
        *,
        project_id: Optional[str] = None,
        database_id: Optional[str] = None,
        api_key: Optional[str] = None,
        email: Optional[str] = None,
        password: Optional[str] = None,
        timeout: float = 20.0,
    ) -> None:
        self.project_id = (project_id or DEFAULT_PROJECT_ID).strip()
        self.database_id = (database_id or DEFAULT_DATABASE_ID).strip() or "(default)"
        self.api_key = (api_key or os.getenv("FIREBASE_WEB_API_KEY") or DEFAULT_WEB_API_KEY).strip()
        self.email = (email or os.getenv("FIREBASE_BOT_EMAIL") or "").strip()
        self.password = (password or os.getenv("FIREBASE_BOT_PASSWORD") or "").strip()
        self.timeout = timeout

        self.uid: str = ""
        self.signed_in_email: str = ""
        self._id_token: str = ""
        self._refresh_token: str = ""
        self._token_obtained_at: float = 0.0
        # follow_redirects=False guarantees httpx never strips the Authorization header on redirects
        self._http = httpx.Client(timeout=timeout, follow_redirects=False)

        if not self.api_key:
            raise RuntimeError(
                "FIREBASE_WEB_API_KEY is missing (and firebase-applet-config.json has no apiKey)."
            )
        if not self.email or not self.password:
            raise RuntimeError(
                "Firebase bot credentials not configured. Set FIREBASE_BOT_EMAIL and "
                "FIREBASE_BOT_PASSWORD in GitHub Secrets or agents/.env (or pass --dry-run)."
            )
        self._sign_in()

    @property
    def documents_base_url(self) -> str:
        return (
            f"https://firestore.googleapis.com/v1/projects/{self.project_id}"
            f"/databases/{self.database_id}/documents"
        )

    @property
    def document_name_prefix(self) -> str:
        return f"projects/{self.project_id}/databases/{self.database_id}/documents"

    def _sign_in(self) -> None:
        url = (
            f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword"
            f"?key={self.api_key}"
        )
        resp = self._http.post(
            url,
            json={
                "email": self.email,
                "password": self.password,
                "returnSecureToken": True,
            },
        )
        if resp.status_code != 200:
            raise RuntimeError(
                f"Firebase Email/Password sign-in failed (HTTP {resp.status_code}): {resp.text}"
            )
        data = resp.json()
        self.uid = str(data.get("localId") or "").strip()
        self.signed_in_email = str(data.get("email") or self.email).strip()
        self._id_token = str(data.get("idToken") or "").strip()
        self._refresh_token = str(data.get("refreshToken") or "").strip()
        self._token_obtained_at = time.monotonic()
        if not self._id_token:
            raise RuntimeError("Firebase sign-in succeeded but returned no idToken.")
        print(
            f"[firestore] Authenticated via Email/Password -> "
            f"uid={self.uid or 'unknown'}, email={self.signed_in_email}, "
            f"project={self.project_id}, database={self.database_id}"
        )

    def _refresh_id_token(self) -> None:
        if not self._refresh_token:
            self._sign_in()
            return
        url = f"https://securetoken.googleapis.com/v1/token?key={self.api_key}"
        resp = self._http.post(
            url,
            data={"grant_type": "refresh_token", "refresh_token": self._refresh_token},
        )
        if resp.status_code != 200:
            self._sign_in()
            return
        data = resp.json()
        new_token = str(data.get("id_token") or "").strip()
        if not new_token:
            self._sign_in()
            return
        self._id_token = new_token
        self._refresh_token = str(data.get("refresh_token") or self._refresh_token).strip()
        self._token_obtained_at = time.monotonic()

    def _auth_headers(self) -> dict[str, str]:
        if not self._id_token or (time.monotonic() - self._token_obtained_at) >= self.TOKEN_REFRESH_SECONDS:
            self._refresh_id_token()
        if not self._id_token:
            raise RuntimeError("Missing Firebase ID token for Firestore REST request.")
        return {
            "Authorization": f"Bearer {self._id_token}",
            "Content-Type": "application/json",
        }

    def list_documents(self, collection: str, page_size: int = 300) -> list[tuple[str, dict[str, Any]]]:
        """
        Read every document in a top-level collection with `:runQuery`.
        The plain REST list request returns HTTP 403 on this database even when the rules
        allow the read, while `:runQuery` is accepted.
        """
        url = f"{self.documents_base_url}:runQuery?key={self.api_key}"
        query = {"structuredQuery": {"from": [{"collectionId": collection}]}}
        resp = self._http.post(url, headers=self._auth_headers(), json=query)
        if resp.status_code != 200:
            raise RuntimeError(
                f"Firestore READ failed on {collection} "
                f"(uid={self.uid or 'unknown'}, HTTP {resp.status_code}): {resp.text}"
            )
        return [_decode_firestore_doc(row["document"]) for row in resp.json() if "document" in row]

    def get_document(self, collection: str, doc_id: str) -> Optional[dict[str, Any]]:
        url = f"{self.documents_base_url}/{collection}/{doc_id}"
        resp = self._http.get(url, headers=self._auth_headers())
        if resp.status_code == 404:
            return None
        if resp.status_code != 200:
            raise RuntimeError(
                f"Firestore GET failed on {url} (uid={self.uid or 'unknown'}, HTTP {resp.status_code}): {resp.text}"
            )
        _, decoded = _decode_firestore_doc(resp.json())
        return decoded

    def upsert_document(
        self,
        collection: str,
        doc_id: str,
        data: dict[str, Any],
        *,
        server_timestamp_fields: Optional[list[str]] = None,
        merge: bool = True,
    ) -> str:
        """
        Idempotently create or update a document via Firestore REST `:commit` so
        server timestamps (`REQUEST_TIME`) match `firestore.rules` `request.time` checks.
        Raises RuntimeError with exact path, UID, HTTP status, and response body on any failure.
        """
        doc_name = f"{self.document_name_prefix}/{collection}/{doc_id}"
        fields = {k: _to_firestore_value(v) for k, v in data.items() if v is not None}
        write_op: dict[str, Any] = {
            "update": {
                "name": doc_name,
                "fields": fields,
            }
        }
        if merge:
            write_op["updateMask"] = {"fieldPaths": list(fields.keys())}
        if server_timestamp_fields:
            write_op["updateTransforms"] = [
                {"fieldPath": fp, "setToServerValue": "REQUEST_TIME"}
                for fp in server_timestamp_fields
            ]
        commit_url = f"{self.documents_base_url}:commit"
        resp = self._http.post(
            commit_url,
            headers=self._auth_headers(),
            json={"writes": [write_op]},
        )
        if resp.status_code != 200:
            raise RuntimeError(
                f"Firestore WRITE failed on {doc_name} (uid={self.uid or 'unknown'}, HTTP {resp.status_code}): {resp.text}"
            )
        return doc_id

    def patch_document(
        self,
        collection: str,
        doc_id: str,
        fields: dict[str, Any],
        *,
        server_timestamp_fields: Optional[list[str]] = None,
    ) -> str:
        """Patch specific fields on an existing document."""
        return self.upsert_document(
            collection,
            doc_id,
            fields,
            server_timestamp_fields=server_timestamp_fields,
            merge=True,
        )


_firestore_client: Optional[FirestoreRestClient] = None


def get_firestore_client() -> FirestoreRestClient:
    """Lazily initialize the Email/Password-authenticated Firestore REST client."""
    global _firestore_client
    if _firestore_client is not None:
        return _firestore_client
    _firestore_client = FirestoreRestClient()
    return _firestore_client

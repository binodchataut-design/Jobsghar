"""Shared configuration, Pydantic schemas, hashing, and Firestore client for JobsGhar agents."""

from __future__ import annotations

import hashlib
import json
import os
import re
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Literal, Optional

from dotenv import load_dotenv
from pydantic import BaseModel, Field

AGENTS_DIR = Path(__file__).resolve().parent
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

DEFAULT_PROJECT_ID = os.getenv("FIREBASE_PROJECT_ID", "abstract-design-7wx5p")
DEFAULT_DATABASE_ID = os.getenv(
    "FIRESTORE_DATABASE_ID", "ai-studio-e27afc66-7d15-4809-b3a2-ce4fc3095719"
)
DEFAULT_STORAGE_BUCKET = os.getenv(
    "FIREBASE_STORAGE_BUCKET", "abstract-design-7wx5p.firebasestorage.app"
)


def today_nepal_ad() -> date:
    """Return today's date in Asia/Kathmandu (+05:45)."""
    return datetime.now(NEPAL_TZ).date()


def today_nepal_iso() -> str:
    return today_nepal_ad().isoformat()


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
    salary: str = ""
    notice_number: str = ""
    estimated_budget: str = ""
    deadline_ad: str = ""
    deadline_bs: Optional[str] = None
    keywords_hint: list[str] = Field(default_factory=list)
    # True when the individual vacancy/tender page was fetched successfully (skip a 2nd live check)
    detail_fetched: bool = False
    # Employer logo found INSIDE the vacancy page (JSON-LD hiringOrganization.logo / company-logo img)
    logo_hint: str = ""
    # True only when `organization` is the website owner itself (e.g. PSC on psc.gov.np), so the
    # site's own header/og:image logo is a legitimate logo for it. False for job-portal listings.
    org_is_site_owner: bool = False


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
    drafts_created: int = 0
    discovery_method: str = "html"
    last_run_at: str = ""
    last_error: Optional[str] = None
    # Local-only diagnostics (not written to Firestore): sample of URLs/reject reasons for --verbose
    debug_samples: list[str] = Field(default_factory=list)



class DraftDocument(BaseModel):
    """Unified Firestore `drafts/{dedupe_hash}` document schema aligned with firestore.rules."""

    type: Literal["job", "tender", "blog"]
    status: Literal["pending", "approved", "rejected"] = "pending"
    confidence_score: Literal["green", "yellow", "red"] = "yellow"
    confidence_notes: list[str] = Field(default_factory=list)
    source_url: str
    source_name: str
    dedupe_hash: str

    title: str
    organization: str
    location: str
    category: str
    deadline_ad: str = ""
    deadline_bs: Optional[str] = None
    summary_en: str
    summary_np: str = ""
    requirements: list[str] = Field(default_factory=list)
    requirements_text: Optional[str] = None
    about_company: Optional[str] = None
    job_type: Optional[str] = None
    experience_level: Optional[str] = None
    salary: Optional[str] = None
    notice_number: Optional[str] = None
    estimated_budget: Optional[str] = None
    how_to_apply: str = ""

    seo_title: str
    meta_description: str
    slug: str
    keywords: list[str] = Field(default_factory=list)

    logo_url: Optional[str] = None
    cover_image_url: Optional[str] = None
    social_card_url: Optional[str] = None
    social_caption_fb: str = ""
    social_caption_tg: str = ""


_firestore_client = None


def get_firestore_client():
    """Lazily initialize firebase-admin Firestore client targeting JobsGhar's named database."""
    global _firestore_client
    if _firestore_client is not None:
        return _firestore_client

    import firebase_admin  # type: ignore
    from firebase_admin import credentials, firestore  # type: ignore

    if not firebase_admin._apps:
        raw_json = os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip()
        cred_path = os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
        if raw_json:
            cred = credentials.Certificate(json.loads(raw_json))
            firebase_admin.initialize_app(
                cred,
                {"projectId": DEFAULT_PROJECT_ID, "storageBucket": DEFAULT_STORAGE_BUCKET},
            )
        elif cred_path and Path(cred_path).exists():
            cred = credentials.Certificate(cred_path)
            firebase_admin.initialize_app(
                cred,
                {"projectId": DEFAULT_PROJECT_ID, "storageBucket": DEFAULT_STORAGE_BUCKET},
            )
        else:
            raise RuntimeError(
                "Firebase credentials not configured. Set GOOGLE_APPLICATION_CREDENTIALS "
                "or FIREBASE_SERVICE_ACCOUNT_JSON in agents/.env (or pass --dry-run)."
            )

    _firestore_client = firestore.client(database_id=DEFAULT_DATABASE_ID)
    return _firestore_client

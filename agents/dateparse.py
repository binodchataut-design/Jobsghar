"""Deadline extraction for Nepal job/tender pages.

Why this module exists
----------------------
The old scout grabbed the FIRST date found anywhere in the page text. Job portals print the
*posted* date before the deadline, so the "deadline" became a past date and the verifier rejected
the vacancy as "Expired deadline". Government notices also write dates in Nepali (Devanagari)
digits, e.g. ``२०८३/०८/२५``, which the old regexes never saw.

Strategy (in order):
1. Normalise Devanagari digits and separators.
2. Collect every date (AD ISO, D-M-Y, "Dec 25, 2026", "25th December 2026", BS) with its position.
3. Prefer a date that sits right after a deadline keyword ("apply before", "deadline",
   "closing date", "valid through", "last date", "अन्तिम मिति" ...).
4. Otherwise ignore dates labelled "posted/published/updated" and past dates, and take the
   latest remaining future date.
5. Finally fall back to relative phrases ("5 days left", "expires today").
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Optional

from config import bs_to_ad_iso, today_nepal_ad

_DEVANAGARI = str.maketrans("०१२३४५६७८९", "0123456789")

MONTHS = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
    "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
}
_MON = r"(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)"

ISO_RE = re.compile(r"(?<!\d)(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)")
DMY_RE = re.compile(r"(?<!\d)(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})(?!\d)")
MDY_NAME_RE = re.compile(rf"\b{_MON}\.?\s+(\d{{1,2}})(?:st|nd|rd|th)?,?\s+(20\d{{2}})\b", re.I)
DMY_NAME_RE = re.compile(rf"\b(\d{{1,2}})(?:st|nd|rd|th)?\s+(?:of\s+)?{_MON}\.?,?\s+(20\d{{2}})\b", re.I)

DEADLINE_KEYWORDS = re.compile(
    r"(apply\s+before|apply\s+by|application\s+deadline|deadline|closing\s+date|closes?\s+on|"
    r"close\s+date|last\s+date|last\s+day|valid\s+(?:through|until|till)|expires?\s+on|expiry\s+date|"
    r"end\s+date|submission\s+(?:deadline|date)|bid\s+(?:closing|submission)\s+date|due\s+date|"
    r"अन्तिम\s*मिति|म्याद|दरखास्त\s*दिने\s*अन्तिम|बोलपत्र\s*पेस\s*गर्ने\s*अन्तिम)",
    re.I,
)
POSTED_KEYWORDS = re.compile(
    r"(posted|published|publish\s+date|date\s+posted|updated|created|opening\s+date|start\s+date|"
    r"issued|प्रकाशित\s*मिति|सूचना\s*प्रकाशित)",
    re.I,
)

REL_TODAY = re.compile(r"\b(?:expires?|ends?|closing|closes?)\s+today\b|\blast\s+day\s+today\b", re.I)
REL_TOMORROW = re.compile(r"\b(?:expires?|ends?|closing)\s+tomorrow\b|\b1\s+day\s+(?:left|remaining|to\s+go)\b", re.I)
REL_DAYS = re.compile(r"\b(\d{1,3})\s+days?\s+(?:left|remaining|from\s+now|to\s+go|to\s+apply)\b", re.I)
REL_WEEKS = re.compile(r"\b(\d{1,2})\s+weeks?\s+(?:left|remaining|from\s+now)\b", re.I)
REL_MONTHS = re.compile(r"\b(\d{1,2})\s+months?\s+(?:left|remaining|from\s+now)\b", re.I)

# Nepali BS years currently in use (2082-2095 ~ AD 2025-2039)
BS_YEAR_MIN, BS_YEAR_MAX = 2082, 2095


@dataclass
class FoundDate:
    iso_ad: str
    pos: int
    is_bs: bool = False
    bs_str: Optional[str] = None


@dataclass
class DeadlineResult:
    deadline_ad: str = ""
    deadline_bs: Optional[str] = None
    anchored: bool = False  # True when picked next to an explicit deadline keyword
    note: str = ""


def normalize_text(text: str) -> str:
    """Devanagari digits -> ASCII, Nepali danda used as a date separator -> '-'."""
    out = (text or "").translate(_DEVANAGARI)
    out = re.sub(r"(?<=\d)\s*[।|]\s*(?=\d)", "-", out)
    return out


def _safe_date(y: int, m: int, d: int) -> Optional[date]:
    try:
        return date(y, m, d)
    except ValueError:
        return None


def _collect_dates(text: str) -> list[FoundDate]:
    found: list[FoundDate] = []

    for m in ISO_RE.finditer(text):
        y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if BS_YEAR_MIN <= y <= BS_YEAR_MAX:
            continue  # handled below as BS
        dt = _safe_date(y, mo, d)
        if dt:
            found.append(FoundDate(dt.isoformat(), m.start()))

    for m in DMY_RE.finditer(text):
        d, mo, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
        dt = _safe_date(y, mo, d)
        if dt:
            found.append(FoundDate(dt.isoformat(), m.start()))

    for m in MDY_NAME_RE.finditer(text):
        dt = _safe_date(int(m.group(3)), MONTHS[m.group(1)[:3].lower()], int(m.group(2)))
        if dt:
            found.append(FoundDate(dt.isoformat(), m.start()))

    for m in DMY_NAME_RE.finditer(text):
        dt = _safe_date(int(m.group(3)), MONTHS[m.group(2)[:3].lower()], int(m.group(1)))
        if dt:
            found.append(FoundDate(dt.isoformat(), m.start()))

    # Bikram Sambat dates (2082-2095)
    for m in re.finditer(r"(?<!\d)(20[89]\d)[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)", text):
        y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if not (BS_YEAR_MIN <= y <= BS_YEAR_MAX and 1 <= mo <= 12 and 1 <= d <= 32):
            continue
        bs_str = f"{y}-{mo:02d}-{d:02d}"
        ad = bs_to_ad_iso(bs_str)
        if ad:
            found.append(FoundDate(ad, m.start(), is_bs=True, bs_str=bs_str))

    found.sort(key=lambda f: f.pos)
    return found


def extract_deadline(text: str, today: Optional[date] = None) -> DeadlineResult:
    """Return the best deadline found in ``text`` (see module docstring for the strategy)."""
    ref = today or today_nepal_ad()
    body = normalize_text(text)
    dates = _collect_dates(body)

    def pack(fd: FoundDate, anchored: bool, note: str) -> DeadlineResult:
        # always surface a BS date if the same page has one
        bs = fd.bs_str or next((x.bs_str for x in dates if x.is_bs), None)
        return DeadlineResult(fd.iso_ad, bs, anchored, note)

    # 1. Date right after a deadline keyword
    anchored: list[FoundDate] = []
    for kw in DEADLINE_KEYWORDS.finditer(body):
        window_start, window_end = kw.end(), kw.end() + 60
        for fd in dates:
            if window_start <= fd.pos <= window_end:
                anchored.append(fd)
                break
    if anchored:
        # when several keyword-anchored dates exist, the latest is the real closing date
        best = max(anchored, key=lambda f: f.iso_ad)
        return pack(best, True, f"Deadline read next to a deadline label ({best.iso_ad})")

    # 2. Unlabelled dates: drop 'posted/updated' ones and anything already in the past
    usable: list[FoundDate] = []
    for fd in dates:
        before = body[max(0, fd.pos - 40): fd.pos]
        if POSTED_KEYWORDS.search(before):
            continue
        try:
            if date.fromisoformat(fd.iso_ad) < ref:
                continue
        except ValueError:
            continue
        usable.append(fd)
    if usable:
        best = max(usable, key=lambda f: f.iso_ad)
        return pack(best, False, f"Deadline guessed from latest upcoming date on page ({best.iso_ad})")

    # 3. Relative phrases
    if REL_TODAY.search(body):
        return DeadlineResult(ref.isoformat(), None, True, "Deadline: expires today")
    if REL_TOMORROW.search(body):
        return DeadlineResult((ref + timedelta(days=1)).isoformat(), None, True, "Deadline: 1 day left")
    m = REL_DAYS.search(body)
    if m:
        n = min(int(m.group(1)), 180)
        return DeadlineResult((ref + timedelta(days=n)).isoformat(), None, True, f"Deadline from '{m.group(0)}'")
    m = REL_WEEKS.search(body)
    if m:
        n = min(int(m.group(1)), 26)
        return DeadlineResult((ref + timedelta(days=n * 7)).isoformat(), None, True, f"Deadline from '{m.group(0)}'")
    m = REL_MONTHS.search(body)
    if m:
        n = min(int(m.group(1)), 6)
        return DeadlineResult((ref + timedelta(days=n * 30)).isoformat(), None, True, f"Deadline from '{m.group(0)}'")

    # 4. Only past dates exist and none was labelled as a deadline -> unknown (do not call it expired)
    bs = next((x.bs_str for x in dates if x.is_bs), None)
    return DeadlineResult("", bs, False, "")


POSTED_TODAY_RE = re.compile(
    r"\b(?:posted|published|updated|issued)\s*(?:on|:)?\s*today\b|\bjust\s+now\b|"
    r"\b\d{1,2}\s+(?:hours?|hrs?|minutes?|mins?)\s+ago\b",
    re.I,
)
POSTED_YESTERDAY_RE = re.compile(
    r"\b(?:posted|published|updated|issued)?\s*yesterday\b|\b1\s+day\s+ago\b",
    re.I,
)
POSTED_DAYS_AGO_RE = re.compile(r"\b(\d{1,3})\s+days?\s+ago\b", re.I)
POSTED_WEEKS_AGO_RE = re.compile(r"\b(\d{1,2})\s+weeks?\s+ago\b", re.I)
POSTED_MONTHS_AGO_RE = re.compile(r"\b(\d{1,2})\s+months?\s+ago\b", re.I)


def extract_posted_date(text: str, today: Optional[date] = None) -> tuple[str, str]:
    """
    Extract the posting / publication date (AD ISO YYYY-MM-DD) from page text without confusing it
    with a deadline. Supports explicit AD/BS labels ('Posted on', 'Published', 'प्रकाशित मिति')
    and relative phrases ('today', '3 hours ago', 'yesterday', '2 days ago', '1 week ago').
    Returns (iso_ad_date, note) or ('', '') if no posting date can be found.
    """
    ref = today or today_nepal_ad()
    body = normalize_text(text)
    dates = _collect_dates(body)

    # 1. Explicit date right after a posted/published keyword (must be <= today and not a deadline)
    anchored: list[FoundDate] = []
    for kw in POSTED_KEYWORDS.finditer(body):
        window_start, window_end = kw.end(), kw.end() + 60
        for fd in dates:
            if window_start <= fd.pos <= window_end:
                between = body[kw.end() : fd.pos]
                if DEADLINE_KEYWORDS.search(between):
                    continue
                if fd.iso_ad <= ref.isoformat():
                    anchored.append(fd)
                break
    if anchored:
        best = anchored[0]
        return best.iso_ad, f"Posted date read next to label ({best.iso_ad})"

    # 2. Relative posting phrases ('today', 'x hours ago', 'yesterday', 'x days ago', etc.)
    if POSTED_TODAY_RE.search(body):
        return ref.isoformat(), f"Posted date parsed from relative text (today -> {ref.isoformat()})"

    if POSTED_YESTERDAY_RE.search(body):
        d = (ref - timedelta(days=1)).isoformat()
        return d, f"Posted date parsed from relative text (yesterday -> {d})"

    m = POSTED_DAYS_AGO_RE.search(body)
    if m:
        n = min(365, max(0, int(m.group(1))))
        d = (ref - timedelta(days=n)).isoformat()
        return d, f"Posted date parsed from relative text ('{m.group(0)}' -> {d})"

    m = POSTED_WEEKS_AGO_RE.search(body)
    if m:
        n = min(52, max(1, int(m.group(1))))
        d = (ref - timedelta(days=n * 7)).isoformat()
        return d, f"Posted date parsed from relative text ('{m.group(0)}' -> {d})"

    m = POSTED_MONTHS_AGO_RE.search(body)
    if m:
        n = min(24, max(1, int(m.group(1))))
        d = (ref - timedelta(days=n * 30)).isoformat()
        return d, f"Posted date parsed from relative text ('{m.group(0)}' -> {d})"

    return "", ""

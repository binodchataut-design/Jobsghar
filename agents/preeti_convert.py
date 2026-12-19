"""
Commercially licensed (MIT) Preeti-to-Unicode converter with heuristic detection.

Uses `preeti-unicode-converter==0.1.1` (`preeti_unicode.convert_text`) and ensures
pure Unicode Devanagari and pure English text pass through unmodified.
"""

from __future__ import annotations

import re
from typing import Tuple

from preeti_unicode import convert_text as _preeti_convert_text

_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
_PREETI_SIGNATURE_RE = re.compile(
    r"(?:g\]kfn|sf\]|k\|lt|ljwf|s\\|af\]|df\]|xf\]|cf\]|bf\]|gf\]|tf\]|pf\]|rf\])"
)
# Common Preeti structural tokens: bracket/backslash/pipe/tilde/brace combined with lowercase ASCII
_PREETI_TOKEN_RE = re.compile(r"[a-zA-Z]*[\[\]\\{}|~][a-zA-Z]+|[a-zA-Z]+[\[\]\\{}|~][a-zA-Z]*")
_ENGLISH_STOPWORDS_RE = re.compile(
    r"\b(?:the|and|for|with|from|apply|deadline|vacancy|notice|tender|job|jobs|"
    r"position|salary|location|kathmandu|nepal|email|http|https|www|required|"
    r"experience|qualification|responsibilities|requirements|organization)\b",
    re.IGNORECASE,
)


def is_likely_preeti(text: str) -> bool:
    """
    Heuristic to detect legacy Preeti-encoded ASCII spans while avoiding false
    positives on pure English prose, URLs, or pure Unicode Devanagari.
    """
    if not text or not text.strip():
        return False

    # Pure Unicode Devanagari (no ASCII letters) never needs Preeti conversion
    if _DEVANAGARI_RE.search(text) and not re.search(r"[A-Za-z]", text):
        return False

    # Explicit high-confidence Preeti sequences (e.g. g]kfn, sf], k|lt, ljwf, s\)
    if _PREETI_SIGNATURE_RE.search(text):
        return True

    # If the span contains standard English keywords or URLs/emails, treat as English
    if _ENGLISH_STOPWORDS_RE.search(text) or "@" in text or "://" in text:
        return False

    # Check for Preeti-specific character combinations (e.g. 's\', 'g]', 'k|', 'j[')
    tokens = text.split()
    preeti_like = sum(1 for tok in tokens if _PREETI_TOKEN_RE.search(tok))
    return preeti_like >= 1 and (preeti_like / max(1, len(tokens))) >= 0.25


def convert_preeti_span(text: str) -> str:
    """Convert a confirmed Preeti span to Unicode Devanagari using the MIT converter."""
    if not text:
        return text
    return _preeti_convert_text(text)


def convert_preeti_if_needed(text: str, force: bool = False) -> Tuple[str, bool]:
    """
    Convert Preeti-encoded text to Unicode Devanagari.

    - Pure Unicode Devanagari passes through unmodified.
    - Pure English text passes through unmodified.
    - Mixed lines/segments convert only detected Preeti segments (unless force=True).

    Returns (converted_text, was_converted).
    """
    if not text:
        return text, False

    if force:
        return convert_preeti_span(text), True

    # Fast path: no ASCII letters or Preeti symbols at all
    if not re.search(r"[A-Za-z\[\]\\{}|~]", text):
        return text, False

    # Process line-by-line, and within a line separate Unicode Devanagari runs from
    # non-Devanagari segments so mixed strings like "नेपाल g]kfn" convert cleanly.
    changed = False
    out_lines: list[str] = []
    segment_re = re.compile(r"([\u0900-\u097F\s]+|[^\u0900-\u097F]+)")

    for line in text.splitlines(keepends=True):
        if _DEVANAGARI_RE.search(line):
            parts: list[str] = []
            for seg in segment_re.findall(line):
                if _DEVANAGARI_RE.search(seg) or not seg.strip():
                    parts.append(seg)
                elif is_likely_preeti(seg):
                    leading = seg[: len(seg) - len(seg.lstrip())]
                    trailing = seg[len(seg.rstrip()) :]
                    core = seg.strip()
                    parts.append(f"{leading}{convert_preeti_span(core)}{trailing}")
                    changed = True
                else:
                    parts.append(seg)
            out_lines.append("".join(parts))
        elif is_likely_preeti(line):
            leading = line[: len(line) - len(line.lstrip())]
            trailing = line[len(line.rstrip()) :]
            core = line.strip()
            out_lines.append(f"{leading}{convert_preeti_span(core)}{trailing}")
            changed = True
        else:
            out_lines.append(line)

    return "".join(out_lines), changed

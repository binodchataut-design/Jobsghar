"""Branded 1080x1350 (4:5 portrait) social media card generator using Pillow."""

from __future__ import annotations

import base64
import io
import re
from pathlib import Path
from typing import Optional

from PIL import Image, ImageDraw, ImageFont, features

from config import (
    AGENTS_DIR,
    BRAND_ACCENT,
    BRAND_DARK,
    BRAND_MUTED,
    BRAND_PRIMARY,
    BRAND_TEXT,
    BRAND_TINT,
    BRAND_TINT_BORDER,
    CARDS_DIR,
    is_social_cards_enabled,
    slugify,
)

CARD_W = 1080
CARD_H = 1350


FONT_DIR = AGENTS_DIR / "assets" / "fonts"
_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
_GENERIC_ORGS = {"", "nepal employer", "employer", "unknown"}


def _load_font(size: int, bold: bool = False, text: str = "") -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    """
    Latin text -> DejaVu/Liberation. Text containing Nepali (Devanagari) -> bundled Mukta (covers both
    Devanagari AND Latin, so mixed titles like "SOS बाल गाउँ" render fully), laid out with Raqm when
    available so vowel signs and conjuncts render correctly.
    (Before this, Nepali titles were drawn as empty boxes.)
    """
    if text and _DEVANAGARI_RE.search(text):
        path = FONT_DIR / ("Mukta-Bold.ttf" if bold else "Mukta-Regular.ttf")
        if path.exists():
            try:
                engine = ImageFont.Layout.RAQM if features.check("raqm") else ImageFont.Layout.BASIC
                return ImageFont.truetype(str(path), size, layout_engine=engine)
            except OSError:
                pass
    candidates = (
        [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        ]
        if bold
        else [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        ]
    )
    for path_s in candidates:
        if Path(path_s).exists():
            try:
                return ImageFont.truetype(path_s, size)
            except OSError:
                continue
    return ImageFont.load_default()


def _text_w(draw: ImageDraw.ImageDraw, text: str, font) -> int:
    bb = draw.textbbox((0, 0), text, font=font)
    return bb[2] - bb[0]


def _fit_text(
    draw: ImageDraw.ImageDraw, text: str, max_w: int, start: int, min_size: int, bold: bool = True
) -> tuple[str, ImageFont.FreeTypeFont | ImageFont.ImageFont]:
    """Shrink the font until the text fits `max_w`; as a last resort cut it with an ellipsis."""
    text = " ".join((text or "").split())
    size = start
    while size >= min_size:
        font = _load_font(size, bold, text)
        if _text_w(draw, text, font) <= max_w:
            return text, font
        size -= 2
    font = _load_font(min_size, bold, text)
    while len(text) > 4 and _text_w(draw, text + "…", font) > max_w:
        text = text[:-1].rstrip()
    return text + "…", font


def _wrap_px(draw: ImageDraw.ImageDraw, text: str, font, max_w: int, max_lines: int) -> tuple[list[str], bool]:
    """Greedy word wrap by pixel width. Returns (lines, was_truncated)."""
    words = " ".join((text or "").split()).split(" ")
    lines: list[str] = []
    cur = ""
    for w in words:
        trial = f"{cur} {w}".strip()
        if _text_w(draw, trial, font) <= max_w:
            cur = trial
            continue
        if cur:
            lines.append(cur)
        cur = w
        while _text_w(draw, cur, font) > max_w and len(cur) > 1:  # very long single word
            cut = len(cur) - 1
            while cut > 1 and _text_w(draw, cur[:cut], font) > max_w:
                cut -= 1
            lines.append(cur[:cut])
            cur = cur[cut:]
    if cur:
        lines.append(cur)
    truncated = len(lines) > max_lines
    lines = lines[:max_lines]
    if truncated:
        last = lines[-1]
        while len(last) > 3 and _text_w(draw, last + "…", font) > max_w:
            last = last[:-1].rstrip()
        lines[-1] = last + "…"
    return lines, truncated


def _draw_pill_text(draw: ImageDraw.ImageDraw, cx: int, cy: int, text: str, font, fill: str) -> None:
    """Text centred both ways on (cx, cy) - keeps shrunken fonts aligned inside pills."""
    draw.text((cx, cy), text, font=font, fill=fill, anchor="mm")


def _draw_centered_text(
    draw: ImageDraw.ImageDraw,
    y: int,
    text: str,
    font: ImageFont.FreeTypeFont | ImageFont.ImageFont,
    fill: str,
    center_x: int = CARD_W // 2,
) -> int:
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    draw.text((center_x - tw / 2 - bbox[0], y), text, font=font, fill=fill)
    return th


def generate_social_card(
    *,
    content_type: str,
    title: str,
    organization: str,
    location: str,
    deadline_ad: str,
    slug: str,
    logo_png_path: Optional[Path] = None,
) -> tuple[Path, str]:
    """
    Render a 1080x1350 (4:5 portrait) branded PNG card matching JobsGhar's design system.
    Returns (saved_png_path, compact_jpeg_preview_data_url_for_admin_ui).
    """
    img = Image.new("RGB", (CARD_W, CARD_H), BRAND_TINT)
    draw = ImageDraw.Draw(img)

    # Top brand header band
    draw.rectangle([(0, 0), (CARD_W, 220)], fill=BRAND_DARK)
    draw.rectangle([(0, 212), (CARD_W, 220)], fill=BRAND_ACCENT)

    # Top pill badge
    badge_text = (
        "TENDER NOTICE · NEPAL"
        if content_type == "tender"
        else "CAREER GUIDE · NEPAL"
        if content_type == "blog"
        else "HIRING IN NEPAL"
    )
    badge_font = _load_font(30, bold=True)
    bb = draw.textbbox((0, 0), badge_text, font=badge_font)
    bw = (bb[2] - bb[0]) + 88
    bx0 = (CARD_W - bw) // 2
    draw.rounded_rectangle([(bx0, 74), (bx0 + bw, 146)], radius=36, fill=BRAND_ACCENT)
    _draw_centered_text(draw, 93, badge_text, badge_font, BRAND_TEXT)

    # Main white elevated card body
    draw.rounded_rectangle(
        [(64, 268), (CARD_W - 64, 1080)],
        radius=36,
        fill="#FFFFFF",
        outline=BRAND_TINT_BORDER,
        width=4,
    )

    # Framed centered logo box
    box_size = 220
    box_x0 = (CARD_W - box_size) // 2
    box_y0 = 316
    draw.rounded_rectangle(
        [(box_x0, box_y0), (box_x0 + box_size, box_y0 + box_size)],
        radius=32,
        fill="#F8FBFF",
        outline=BRAND_TINT_BORDER,
        width=4,
    )

    logo_drawn = False
    if logo_png_path and logo_png_path.exists():
        try:
            logo_im = Image.open(logo_png_path).convert("RGBA")
            logo_im.thumbnail((176, 176), Image.Resampling.LANCZOS)
            lx = box_x0 + (box_size - logo_im.width) // 2
            ly = box_y0 + (box_size - logo_im.height) // 2
            img.paste(logo_im, (lx, ly), logo_im)
            logo_drawn = True
        except Exception:
            pass
    if not logo_drawn:
        # No employer logo (blog cards): show the JobsGhar brand mark instead of an empty box
        mark = 140
        mx0 = box_x0 + (box_size - mark) // 2
        my0 = box_y0 + (box_size - mark) // 2
        draw.rounded_rectangle([(mx0, my0), (mx0 + mark, my0 + mark)], radius=34, fill=BRAND_PRIMARY)
        _draw_centered_text(draw, my0 + 30, "JG", _load_font(62, bold=True), "#FFFFFF")

    # Bold Job / Tender Title: wrap by pixel width, shrink the font before cutting text
    clean_title = " ".join(title.split())
    title_lines: list[str] = []
    title_font = _load_font(48, True, clean_title)
    for size in (48, 42, 38, 34):
        title_font = _load_font(size, True, clean_title)
        title_lines, cut = _wrap_px(draw, clean_title, title_font, CARD_W - 2 * 118, 3)
        if not cut:
            break
    cur_y = 582
    line_h = int(title_font.size * 1.3) if hasattr(title_font, "size") else 60
    for line in title_lines:
        _draw_centered_text(draw, cur_y, line, title_font, BRAND_TEXT)
        cur_y += line_h

    # Metadata pills: Organization, Location, Deadline
    org_y = max(cur_y + 20, 790)
    draw.rounded_rectangle(
        [(118, org_y), (CARD_W - 118, org_y + 78)],
        radius=20,
        fill=BRAND_TINT,
        outline=BRAND_TINT_BORDER,
        width=2,
    )
    org_label = (
        organization
        if (organization or "").strip().lower() not in _GENERIC_ORGS
        else "Full details on JobsGhar"
    )
    org_text, org_font = _fit_text(draw, org_label, CARD_W - 2 * 118 - 40, 32, 22)
    _draw_pill_text(draw, CARD_W // 2, org_y + 39, org_text, org_font, BRAND_DARK)

    pill_y = org_y + 102
    # Location pill (left)
    draw.rounded_rectangle(
        [(118, pill_y), (524, pill_y + 74)],
        radius=20,
        fill="#F8FBFF",
        outline=BRAND_TINT_BORDER,
        width=2,
    )
    loc_text, loc_font = _fit_text(draw, f"Location: {location}", 406 - 36, 28, 24)
    if loc_text.endswith("…"):  # too long even small -> drop the label, keep the place name readable
        loc_text, loc_font = _fit_text(draw, location, 406 - 36, 28, 20)
    _draw_pill_text(draw, 321, pill_y + 37, loc_text, loc_font, BRAND_MUTED)

    # Deadline pill (right)
    dl_label = f"Deadline: {deadline_ad}" if deadline_ad else "Read on JobsGhar"
    draw.rounded_rectangle(
        [(556, pill_y), (CARD_W - 118, pill_y + 74)],
        radius=20,
        fill="#FFF7E6",
        outline=BRAND_ACCENT,
        width=2,
    )
    dl_text, dl_font = _fit_text(draw, dl_label, 406 - 36, 28, 18)
    _draw_pill_text(draw, 759, pill_y + 37, dl_text, dl_font, "#8A5200")

    # Footer bar with JobsGhar branding
    draw.rectangle([(0, 1134), (CARD_W, CARD_H)], fill=BRAND_DARK)
    draw.rectangle([(0, 1134), (CARD_W, 1142)], fill=BRAND_PRIMARY)

    # Small house-briefcase emblem
    draw.rounded_rectangle([(84, 1184), (168, 1268)], radius=20, fill=BRAND_PRIMARY)
    _draw_centered_text(draw, 1204, "JG", _load_font(38, bold=True), "#FFFFFF", center_x=126)

    brand_font = _load_font(44, bold=True)
    tagline_font = _load_font(26, bold=False)
    domain_font = _load_font(32, bold=True)

    draw.text((196, 1182), "JobsGhar", font=brand_font, fill="#FFFFFF")
    draw.text((196, 1238), "Your Career's New Home in Nepal", font=tagline_font, fill=BRAND_TINT_BORDER)

    dom_bbox = draw.textbbox((0, 0), "jobsghar.com", font=domain_font)
    dw = dom_bbox[2] - dom_bbox[0]
    draw.rounded_rectangle(
        [(CARD_W - dw - 124, 1196), (CARD_W - 76, 1262)],
        radius=18,
        fill=BRAND_ACCENT,
    )
    draw.text((CARD_W - dw - 100, 1212), "jobsghar.com", font=domain_font, fill=BRAND_TEXT)

    CARDS_DIR.mkdir(parents=True, exist_ok=True)
    out_path = CARDS_DIR / f"{slugify(slug, 64)}.png"
    img.save(out_path, format="PNG", optimize=True)

    # Generate a compact preview JPEG data URL (< 60 KB) for Firestore Review Queue display
    preview = img.copy()
    preview.thumbnail((540, 675), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    preview.save(buf, format="JPEG", quality=76, optimize=True)
    data_url = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")

    return out_path, data_url


def maybe_generate_social_card(
    *,
    content_type: str,
    title: str,
    organization: str,
    location: str,
    deadline_ad: str,
    slug: str,
    logo_png_path: Optional[Path] = None,
) -> tuple[Optional[Path], Optional[str]]:
    """Generate a social card only when ENABLE_SOCIAL_CARDS=true; otherwise return (None, None)."""
    if not is_social_cards_enabled():
        return None, None
    return generate_social_card(
        content_type=content_type,
        title=title,
        organization=organization,
        location=location,
        deadline_ad=deadline_ad,
        slug=slug,
        logo_png_path=logo_png_path,
    )


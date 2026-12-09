"""Branded 1080x1350 (4:5 portrait) social media card generator using Pillow."""

from __future__ import annotations

import base64
import io
import textwrap
from pathlib import Path
from typing import Optional

from PIL import Image, ImageDraw, ImageFont

from config import (
    BRAND_ACCENT,
    BRAND_DARK,
    BRAND_MUTED,
    BRAND_PRIMARY,
    BRAND_TEXT,
    BRAND_TINT,
    BRAND_TINT_BORDER,
    CARDS_DIR,
    slugify,
)

CARDS_DIR.mkdir(parents=True, exist_ok=True)

CARD_W = 1080
CARD_H = 1350


def _load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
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
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
    return ImageFont.load_default()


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
    draw.text((center_x - tw / 2, y), text, font=font, fill=fill)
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
        "GOVERNMENT / NGO TENDER"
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

    if logo_png_path and logo_png_path.exists():
        try:
            logo_im = Image.open(logo_png_path).convert("RGBA")
            logo_im.thumbnail((176, 176), Image.Resampling.LANCZOS)
            lx = box_x0 + (box_size - logo_im.width) // 2
            ly = box_y0 + (box_size - logo_im.height) // 2
            img.paste(logo_im, (lx, ly), logo_im)
        except Exception:
            pass

    # Bold Job / Tender Title (wrapped cleanly up to 3 lines)
    title_font = _load_font(48, bold=True)
    lines = textwrap.wrap(title.strip(), width=28)[:3]
    if len(lines) == 3 and len(title.strip()) > 84:
        lines[2] = lines[2][:25].rstrip() + "..."
    cur_y = 582
    for line in lines:
        th = _draw_centered_text(draw, cur_y, line, title_font, BRAND_TEXT)
        cur_y += th + 16

    # Metadata pills: Organization, Location, Deadline
    org_font = _load_font(32, bold=True)
    meta_font = _load_font(28, bold=True)

    org_y = max(cur_y + 28, 790)
    draw.rounded_rectangle(
        [(118, org_y), (CARD_W - 118, org_y + 78)],
        radius=20,
        fill=BRAND_TINT,
        outline=BRAND_TINT_BORDER,
        width=2,
    )
    _draw_centered_text(draw, org_y + 21, organization[:44], org_font, BRAND_DARK)

    pill_y = org_y + 102
    # Location pill (left)
    draw.rounded_rectangle(
        [(118, pill_y), (524, pill_y + 74)],
        radius=20,
        fill="#F8FBFF",
        outline=BRAND_TINT_BORDER,
        width=2,
    )
    _draw_centered_text(draw, pill_y + 20, f"Location: {location[:20]}", meta_font, BRAND_MUTED, center_x=321)

    # Deadline pill (right)
    dl_label = f"Deadline: {deadline_ad}" if deadline_ad else "Read on JobsGhar"
    draw.rounded_rectangle(
        [(556, pill_y), (CARD_W - 118, pill_y + 74)],
        radius=20,
        fill="#FFF7E6",
        outline=BRAND_ACCENT,
        width=2,
    )
    _draw_centered_text(draw, pill_y + 20, dl_label[:24], meta_font, "#8A5200", center_x=759)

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

    out_path = CARDS_DIR / f"{slugify(slug, 64)}.png"
    img.save(out_path, format="PNG", optimize=True)

    # Generate a compact preview JPEG data URL (< 60 KB) for Firestore Review Queue display
    preview = img.copy()
    preview.thumbnail((540, 675), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    preview.save(buf, format="JPEG", quality=76, optimize=True)
    data_url = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")

    return out_path, data_url

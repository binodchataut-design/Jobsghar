"""Media extractor: fetches & validates official logos, generates monogram fallbacks, and creates blog covers."""

from __future__ import annotations

import base64
import io
import json
import os
import re
from pathlib import Path
from typing import Optional
from urllib.parse import urljoin

import httpx
from bs4 import BeautifulSoup
from PIL import Image, ImageDraw, ImageFont

from config import BRAND_DARK, BRAND_PRIMARY, COVERS_DIR, LOGOS_DIR, ScoutItem, slugify

LOGOS_DIR.mkdir(parents=True, exist_ok=True)
COVERS_DIR.mkdir(parents=True, exist_ok=True)


def _initials(organization: str) -> str:
    words = [w for w in re.split(r"[^A-Za-z0-9]+", (organization or "").strip()) if w]
    if not words:
        return "JG"
    if len(words) == 1:
        return words[0][:2].upper()
    return (words[0][0] + words[1][0]).upper()


def generate_monogram_badge(organization: str, filename_stem: str) -> tuple[str, Path]:
    """Generate a high-contrast monogram SVG data URL + PNG file on disk."""
    letters = _initials(organization)
    bg = BRAND_DARK if sum(ord(c) for c in letters) % 2 == 0 else BRAND_PRIMARY

    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">'
        f'<rect width="160" height="160" rx="28" fill="{bg}"/>'
        f'<text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" '
        f'fill="#FFFFFF" font-family="Poppins, Inter, sans-serif" font-size="60" font-weight="700">'
        f"{letters}</text></svg>"
    )
    svg_data_url = "data:image/svg+xml;base64," + base64.b64encode(svg.encode("utf-8")).decode("ascii")

    # Also save a crisp PNG copy for social_card.py compositing
    png_path = LOGOS_DIR / f"{slugify(filename_stem, 48)}.png"
    img = Image.new("RGBA", (240, 240), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle([(0, 0), (239, 239)], radius=42, fill=bg)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 92)
    except OSError:
        font = ImageFont.load_default()
    bbox = draw.textbbox((0, 0), letters, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text(((240 - tw) / 2, (240 - th) / 2 - bbox[1]), letters, fill="#FFFFFF", font=font)
    img.save(png_path, format="PNG")

    return svg_data_url, png_path


def _validate_image_bytes(raw: bytes) -> Optional[Image.Image]:
    try:
        img = Image.open(io.BytesIO(raw))
        img.verify()
        img = Image.open(io.BytesIO(raw)).convert("RGBA")
        w, h = img.size
        if w < 32 or h < 32 or w > 4000 or h > 4000:
            return None
        return img
    except Exception:
        return None


def _fetch_valid_logo(client: httpx.Client, url: str) -> Optional[Image.Image]:
    try:
        resp = client.get(url)
        if resp.status_code == 200 and 0 < len(resp.content) <= 2_500_000:
            return _validate_image_bytes(resp.content)
    except Exception:
        return None
    return None


def extract_organization_logo(
    item: ScoutItem,
    skip_http: bool = False,
) -> tuple[str, Path, Optional[str]]:
    """
    Find the logo of the EMPLOYER / PROCURING ENTITY (never of the job portal that listed it).

    Order:
      1. ``item.logo_hint``  - logo found inside the vacancy page itself (JSON-LD hiringOrganization.logo
         or a .company-logo image) -> real employer logo for MeroJob/JobsNepal/etc. listings.
      2. Only when ``item.org_is_site_owner`` (e.g. Lok Sewa Aayog on psc.gov.np): the site's own
         JSON-LD logo / og:image / header logo / favicon.
      3. Branded monogram badge (clearly labelled in the review notes).

    The old code always took the portal page's header/og:image/favicon, so every MeroJob job got the
    MeroJob logo - wrong brand and misleading for visitors.
    """
    local_name = slugify(item.organization, 48)

    if not skip_http:
        timeout = float(os.getenv("AGENT_HTTP_TIMEOUT_SEC", "10"))
        headers = {
            "User-Agent": (
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                "(KHTML, like Gecko) Chrome/126.0 Safari/537.36"
            ),
            "Referer": item.source_url,
        }
        try:
            with httpx.Client(headers=headers, timeout=timeout, follow_redirects=True) as client:
                # 1. employer logo found on the vacancy page
                if item.logo_hint.startswith("https://"):
                    img = _fetch_valid_logo(client, item.logo_hint)
                    if img is not None:
                        local_path = LOGOS_DIR / f"{local_name}.png"
                        img.save(local_path, format="PNG")
                        return item.logo_hint, local_path, None

                # 2. site-owner organisations only
                if item.org_is_site_owner and item.source_url.startswith(("http://", "https://")):
                    resp = client.get(item.source_url)
                    if resp.status_code == 200 and resp.text:
                        soup = BeautifulSoup(resp.text, "lxml")
                        candidates: list[str] = []
                        for script in soup.find_all("script", type="application/ld+json"):
                            try:
                                data = json.loads(script.string or "{}")
                                for obj in data if isinstance(data, list) else [data]:
                                    if not isinstance(obj, dict):
                                        continue
                                    logo = obj.get("logo") or (obj.get("hiringOrganization") or {}).get("logo")
                                    if isinstance(logo, dict):
                                        logo = logo.get("url")
                                    if isinstance(logo, str):
                                        candidates.append(urljoin(item.source_url, logo))
                            except Exception:
                                continue
                        for img_tag in soup.select("header img, .logo img, a.navbar-brand img, img[class*='logo']")[:3]:
                            src = img_tag.get("src")
                            if src:
                                candidates.append(urljoin(item.source_url, str(src)))
                        og = soup.find("meta", property="og:image")
                        if og and og.get("content"):
                            candidates.append(urljoin(item.source_url, str(og["content"])))
                        for icon_link in soup.select("link[rel*='icon']")[:2]:
                            href = icon_link.get("href")
                            if href:
                                candidates.append(urljoin(item.source_url, str(href)))

                        for cand_url in candidates:
                            if not cand_url.startswith("https://"):
                                continue
                            img = _fetch_valid_logo(client, cand_url)
                            if img is not None:
                                local_path = LOGOS_DIR / f"{local_name}.png"
                                img.save(local_path, format="PNG")
                                return cand_url, local_path, None
        except httpx.HTTPError:
            pass

    data_url, local_path = generate_monogram_badge(item.organization, item.organization)
    reason = (
        "Employer logo not on the listing - using branded monogram; upload the real logo in Review Queue"
        if not item.org_is_site_owner
        else "No logo found on source site; using branded monogram fallback"
    )
    return data_url, local_path, reason


def generate_blog_cover_image(item: ScoutItem) -> tuple[Optional[str], Optional[Path], Optional[str]]:
    """
    Generate a clean 16:9 featured cover image for a blog topic via Gemini Imagen API
    (zero embedded text). Falls back gracefully if GEMINI_API_KEY is unset.
    """
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model_name = os.getenv("GEMINI_IMAGE_MODEL", "imagen-3.0-generate-002")
    out_path = COVERS_DIR / f"{slugify(item.title, 56)}.png"

    if not api_key:
        return None, None, "GEMINI_API_KEY not set; attach a 16:9 blog cover image in Review Queue"

    try:
        from google import genai  # type: ignore
        from google.genai import types  # type: ignore

        client = genai.Client(api_key=api_key)
        prompt = (
            f"Clean modern editorial illustration for a Nepal career portal article about: "
            f"{item.title}. Soft blue (#EAF3FC, #2F73BF) and warm amber (#F5A623) palette, "
            f"minimalist vector flat-modern style, warm professional Nepal office vibe, "
            f"strictly NO text, NO letters, NO numbers, NO watermarks."
        )
        result = client.models.generate_images(
            model=model_name,
            prompt=prompt,
            config=types.GenerateImagesConfig(
                number_of_images=1,
                aspect_ratio="16:9",
                output_mime_type="image/png",
            ),
        )
        if result.generated_images:
            raw_bytes = result.generated_images[0].image.image_bytes
            out_path.write_bytes(raw_bytes)
            # Create compact thumbnail data URL for Review Queue preview
            img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
            img.thumbnail((640, 360))
            buf = io.BytesIO()
            img.save(buf, format="JPEG", quality=78)
            data_url = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
            return data_url, out_path, None
    except Exception as exc:
        return None, None, f"Blog cover generation skipped ({exc.__class__.__name__}); attach image manually"

    return None, None, "Blog cover image not returned; attach image manually in Review Queue"

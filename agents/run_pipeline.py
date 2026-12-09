"""Master orchestrator for the JobsGhar Newsroom Staging Pipeline."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

# Allow running as `python agents/run_pipeline.py` from repo root
sys.path.insert(0, str(Path(__file__).resolve().parent))

from config import DraftDocument, OUTPUT_DIR, get_firestore_client
from media_extractor import extract_organization_logo, generate_blog_cover_image
from scout import run_scout
from social_card import generate_social_card
from verifier import load_existing_dedupe_hashes, verify_item
from writer_seo import generate_writer_seo

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


def write_draft_to_firestore(draft: DraftDocument) -> str:
    from firebase_admin import firestore  # type: ignore

    db = get_firestore_client()
    doc_id = draft.dedupe_hash
    doc_ref = db.collection("drafts").document(doc_id)
    if doc_ref.get().exists:
        return doc_id
    payload = draft.model_dump(exclude_none=True)
    payload["created_at"] = firestore.SERVER_TIMESTAMP
    doc_ref.set(payload)
    return doc_id


def run_pipeline(*, mode: str = "test", dry_run: bool = False, offline: bool = False) -> list[DraftDocument]:
    max_per_type = 2 if mode == "test" else 10
    print(f"=== JobsGhar Newsroom Pipeline (mode={mode}, dry_run={dry_run}, offline={offline}) ===")

    # 1. Load existing dedupe hashes & source rejection history
    existing_hashes, rejected_domains = load_existing_dedupe_hashes(dry_run=dry_run)
    print(f"[1/5] Loaded {len(existing_hashes)} existing dedupe hashes, {len(rejected_domains)} logged domains")

    # 2. Scout notices & blog topics (visits individual listing detail pages)
    scout_items = run_scout(
        max_per_type=max_per_type,
        allow_offline_fallback=(mode == "test" or offline),
        offline=offline,
    )
    print(f"[2/5] Scout discovered {len(scout_items)} candidate items")

    staged_drafts: list[DraftDocument] = []
    skipped = 0

    for item in scout_items:
        # 3. Deterministic verification
        ver = verify_item(
            item,
            existing_hashes=existing_hashes,
            rejected_domains=rejected_domains,
            skip_http_check=offline,
        )
        if not ver.accepted:
            skipped += 1
            print(f"  [SKIP] {item.type.upper():6s} | {item.title[:48]} -> {ver.reason}")
            continue

        notes = list(ver.confidence_notes)

        # 4. Writer & SEO (Gemini Structured Outputs or fallback)
        written, writer_note = generate_writer_seo(item, ver.resolved_deadline_ad)
        if writer_note:
            notes.append(writer_note)

        # 5. Media extraction & branded social card
        logo_url = None
        cover_url = None
        social_card_url = None

        if item.type in ("job", "tender"):
            logo_url, logo_png_path, logo_note = extract_organization_logo(item, skip_http=offline)
            if logo_note:
                notes.append(logo_note)
            _, social_card_url = generate_social_card(
                content_type=item.type,
                title=item.title,
                organization=item.organization,
                location=item.location,
                deadline_ad=ver.resolved_deadline_ad,
                slug=written.slug,
                logo_png_path=logo_png_path,
            )
        else:
            cover_url, _, cover_note = generate_blog_cover_image(item)
            if cover_note:
                notes.append(cover_note)
            _, social_card_url = generate_social_card(
                content_type="blog",
                title=item.title,
                organization=item.organization,
                location=item.location,
                deadline_ad="",
                slug=written.slug,
            )

        draft = DraftDocument(
            type=item.type,
            status="pending",
            confidence_score=ver.confidence_score,  # type: ignore[arg-type]
            confidence_notes=notes,
            source_url=item.source_url,
            source_name=item.source_name,
            dedupe_hash=ver.dedupe_hash,
            title=item.title,
            organization=item.organization,
            location=item.location,
            category=item.category,
            deadline_ad=ver.resolved_deadline_ad,
            deadline_bs=item.deadline_bs,
            summary_en=written.summary_en,
            summary_np=written.summary_np,
            requirements=written.requirements,
            requirements_text=written.requirements_text,
            about_company=written.about_company,
            job_type=item.job_type or None,
            experience_level=item.experience_level or None,
            salary=item.salary or None,
            notice_number=item.notice_number or None,
            estimated_budget=item.estimated_budget or None,
            how_to_apply=written.how_to_apply,
            seo_title=written.seo_title,
            meta_description=written.meta_description,
            slug=written.slug,
            keywords=written.keywords,
            logo_url=logo_url,
            cover_image_url=cover_url,
            social_card_url=social_card_url,
            social_caption_fb=written.social_caption_fb,
            social_caption_tg=written.social_caption_tg,
        )

        if not dry_run:
            write_draft_to_firestore(draft)

        existing_hashes.add(ver.dedupe_hash)
        staged_drafts.append(draft)

    # Save local JSON snapshot (also usable with "Import Draft JSON" in /admin/review-queue)
    out_json = OUTPUT_DIR / "latest_drafts.json"
    out_json.write_text(
        json.dumps([d.model_dump(exclude_none=True) for d in staged_drafts], indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    # Print summary table
    print("\n=== Staging Run Summary ===")
    print(f"{'TYPE':<8} | {'CONF':<6} | {'DEADLINE':<10} | {'TITLE':<44} | SOURCE")
    print("-" * 105)
    for d in staged_drafts:
        print(
            f"{d.type.upper():<8} | {d.confidence_score.upper():<6} | {(d.deadline_ad or 'Editorial'):<10} | "
            f"{d.title[:44]:<44} | {d.source_name}"
        )
    print("-" * 105)
    print(
        f"Staged: {len(staged_drafts)} | Skipped: {skipped} | "
        f"Local JSON: {out_json} | Firestore write: {'SKIPPED (--dry-run)' if dry_run else 'WRITTEN'}"
    )
    return staged_drafts


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the JobsGhar Newsroom Staging Pipeline.")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--test", action="store_true", help="Test mode: process 2 items per category.")
    group.add_argument("--prod", action="store_true", help="Production mode: process up to 10 items per category.")
    parser.add_argument("--dry-run", action="store_true", help="Generate cards & JSON locally without writing to Firestore.")
    parser.add_argument("--offline", action="store_true", help="Use offline fixtures and skip live HTTP checks.")
    args = parser.parse_args()

    mode = "prod" if args.prod else "test"
    run_pipeline(mode=mode, dry_run=args.dry_run, offline=args.offline)


if __name__ == "__main__":
    main()

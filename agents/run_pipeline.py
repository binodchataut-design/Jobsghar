"""Master orchestrator for the JobsGhar Newsroom Staging Pipeline."""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from datetime import date, datetime, timezone
from pathlib import Path

# Allow running as `python agents/run_pipeline.py` from repo root
sys.path.insert(0, str(Path(__file__).resolve().parent))

from config import (
    DraftDocument,
    OUTPUT_DIR,
    SourceRunStat,
    ad_to_bs_iso,
    compute_dedupe_hash,
    compute_loose_hash,
    get_firestore_client,
    normalize_url,
    normalize_job_category,
    today_nepal_ad,
)
from dateparse import normalize_ad_or_bs_date
from media_extractor import extract_organization_logo, generate_blog_cover_image
from scout import get_last_blog_topic_report, list_blog_topics_needing_source, run_scout
from social_card import maybe_generate_social_card
from verifier import load_existing_state, verify_draft_quality, verify_item
from writer_seo import check_blog_figures_against_sources, expand_blog_draft, generate_writer_seo

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)


def write_draft_to_firestore(draft: DraftDocument) -> str:
    """
    Idempotently upsert a draft to `drafts/{dedupe_hash}` matching the exact schema used by
    `createDraftAdmin` ("Import Draft JSON") in src/lib/draftStore.ts.
    Raises loudly on any HTTP 400/401/403/5xx error.
    """
    db = get_firestore_client()
    doc_id = draft.dedupe_hash
    raw = draft.model_dump(exclude_none=True)
    summary_cap = 28000 if draft.type == "blog" else 15000
    payload: dict[str, object] = {
        "type": draft.type,
        "status": draft.status,
        "confidence_score": draft.confidence_score,
        "confidence_notes": [str(n)[:240] for n in (draft.confidence_notes or [])[:20]],
        "source_url": (draft.source_url or "https://jobsghar.com")[:500],
        "source_name": (draft.source_name or "JobsGhar Agent")[:120],
        "dedupe_hash": doc_id,
        "title": draft.title.strip()[:200],
        "organization": (draft.organization.strip() or "Nepal Organization")[:160],
        "location": (draft.location.strip() or "Kathmandu")[:120],
        "category": (draft.category.strip() or "Other")[:80],
        "deadline_ad": (draft.deadline_ad or "")[:10],
        "summary_en": (draft.summary_en.strip() or draft.title.strip())[:summary_cap],
        "summary_np": (draft.summary_np or "").strip()[:4000],
        "requirements": [str(r)[:300] for r in (draft.requirements or []) if r][:30],
        "how_to_apply": (draft.how_to_apply or "").strip()[:1450],
        "seo_title": (draft.seo_title or draft.title).strip()[:80],
        "meta_description": (draft.meta_description or draft.summary_en or draft.title).strip()[:200],
        "slug": draft.slug[:160],
        "keywords": [str(k)[:60] for k in (draft.keywords or []) if k][:20],
        "social_caption_fb": "",
        "social_caption_tg": "",
    }
    optional_caps = {
        "deadline_bs": 40,
        "requirements_text": 4800,
        "about_company": 2800,
        "job_type": 40,
        "experience_level": 40,
        "vacancy_count": 40,
        "gender": 40,
        "experience_years": 40,
        "salary": 120,
        "notice_number": 80,
        "estimated_budget": 80,
        "contact_phone": 20,
        "first_seen_at": 40,
        "logo_url": 2000,
        "cover_image_url": 250000,
        "social_card_url": 400000,
        "apply_url": 500,
        "reference_number": 80,
        "notice_subtype": 40,
        "application_email": 160,
        "closing_time": 40,
        "issuing_organization": 160,
        "issuer_type": 30,
        "work_type": 30,
        "apply_route": 20,
        "access_note": 240,
    }
    for key, max_len in optional_caps.items():
        val = raw.get(key)
        if isinstance(val, str) and val.strip():
            payload[key] = val.strip()[:max_len]
    if raw.get("priority_rank") is not None:
        payload["priority_rank"] = int(raw["priority_rank"])
    if raw.get("type") == "tender":
        for jf in ("job_type", "experience_level", "skills"):
            payload.pop(jf, None)
    for list_key in ("document_links", "reference_links"):
        val = raw.get(list_key)
        if isinstance(val, list) and val:
            payload[list_key] = val[:20]
    for bool_key in ("missing_apply_url", "missing_docs", "missing_ref_no", "ocr_low_confidence", "apply_via_portal"):
        if bool(raw.get(bool_key)):
            payload[bool_key] = True

    return db.upsert_document(
        "drafts",
        doc_id,
        payload,
        server_timestamp_fields=["created_at"],
        merge=True,
    )


def write_source_stats_to_firestore(stats: list[SourceRunStat]) -> None:
    """Persist per-source run telemetry to Firestore `agent_source_stats/{source_id}`."""
    db = get_firestore_client()
    for s in stats:
        payload = {
            "source_id": s.source_id,
            "name": s.name[:120],
            "tier": int(s.tier),
            "type": s.type[:32],
            "url": s.url[:300],
            "enabled": bool(s.enabled),
            "http_status": int(s.http_status),
            "response_bytes": int(s.response_bytes),
            "raw_links": int(s.raw_links),
            "links_found": int(s.links_found),
            "skipped_old": int(s.skipped_old),
            "no_posted_date": int(s.no_posted_date),
            "drafts_created": int(s.drafts_created),
            "discovery_method": (s.discovery_method or "html")[:32],
            "last_run_at": s.last_run_at,
        }
        if s.last_error:
            payload["last_error"] = s.last_error[:240]
        db.upsert_document(
            "agent_source_stats",
            s.source_id,
            payload,
            server_timestamp_fields=["updated_at"],
            merge=True,
        )


def write_newsroom_run_to_firestore(
    *,
    mode: str,
    only_blogs: bool,
    jobs_staged: int,
    tenders_staged: int,
    blogs_staged: int,
    total_staged: int,
    skipped: int,
) -> None:
    """Persist the latest newsroom run summary to Firestore `newsroom_runs/latest`."""
    db = get_firestore_client()
    payload = {
        "finished_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "mode": mode[:16],
        "only_blogs": bool(only_blogs),
        "jobs_staged": int(jobs_staged),
        "tenders_staged": int(tenders_staged),
        "blogs_staged": int(blogs_staged),
        "total_staged": int(total_staged),
        "skipped": int(skipped),
    }
    db.upsert_document(
        "newsroom_runs",
        "latest",
        payload,
        server_timestamp_fields=["updated_at"],
        merge=False,
    )


def run_pipeline(
    *,
    mode: str = "test",
    dry_run: bool = False,
    offline: bool = False,
    per_source: int | None = None,
    only: set[str] | None = None,
    verbose: bool = False,
    only_blogs: bool = False,
    max_blogs: int | None = None,
) -> list[DraftDocument]:
    # Quota = ACCEPTED drafts per source (verified, non-duplicate, not expired).
    per_source_limit = per_source if per_source is not None else (3 if mode == "test" else 6)
    if max_blogs is not None:
        max_blogs_per_day = max(0, int(max_blogs))
    else:
        try:
            max_blogs_per_day = max(0, int(os.getenv("MAX_BLOGS_PER_DAY", "1").strip()))
        except ValueError:
            max_blogs_per_day = 1
    print(
        f"=== JobsGhar Newsroom Pipeline (mode={mode}, per_source={per_source_limit}, "
        f"max_blogs_per_day={max_blogs_per_day}, dry_run={dry_run}, offline={offline}, "
        f"only={sorted(only) if only else ('blogs-only' if only_blogs else 'all')}) ==="
    )

    # 1. Load existing dedupe hashes, known source URLs, source rejection history & today's blog count
    state = load_existing_state(dry_run=dry_run)
    existing_hashes, rejected_domains = state.hashes, state.rejected_domains
    blog_limit = max(0, max_blogs_per_day - state.blogs_created_today)
    print(
        f"[1/5] Loaded {len(existing_hashes)} existing dedupe hashes, {len(state.source_urls)} known "
        f"source URLs, {len(rejected_domains)} logged domains, "
        f"blogs created today (Nepal time): {state.blogs_created_today}/{max_blogs_per_day}"
    )
    if blog_limit == 0 and (only_blogs or not only or any(o.endswith("-blog") for o in only)):
        existing_list = ", ".join(getattr(state, "todays_blog_drafts", []) or []) or "none"
        print(
            f"Blog limit reached for today ({state.blogs_created_today}/{max_blogs_per_day}). "
            f"Existing blog draft(s) today: {existing_list}. Nothing to write. "
            f"To write another, run with --max-blogs {state.blogs_created_today + 1} (or workflow blog_limit)."
        )

    # 2. Scout notices & blog topics across ALL tiers (per-source quota)
    scout_items, source_stats = run_scout(
        per_source_limit=per_source_limit,
        blog_limit=blog_limit,
        allow_offline_fallback=offline,
        offline=offline,
        known_urls=state.source_urls,
        existing_hashes=existing_hashes,
        blog_category_counts=state.blog_category_counts,
        only=only,
        verbose=verbose,
        only_blogs=only_blogs,
    )
    stats_by_id: dict[str, SourceRunStat] = {s.source_id: s for s in source_stats}
    skip_reasons_by_source: dict[str, list[str]] = {}
    blog_attempts: list[dict[str, object]] = []
    print(
        f"[2/5] Scout scanned {len(source_stats)} sources across Tiers 1-3 "
        f"and discovered {len(scout_items)} candidate items"
    )

    from scout import prioritize_items_for_quota

    scout_items = prioritize_items_for_quota(scout_items)
    staged_drafts: list[DraftDocument] = []
    skipped = 0

    accepted_per_source: dict[str, int] = {}
    blogs_staged_this_run = 0

    for item in scout_items:
        if item.type == "blog":
            if blogs_staged_this_run >= blog_limit:
                continue  # daily blog limit already reached
        else:
            if accepted_per_source.get(item.source_id, 0) >= per_source_limit:
                continue  # source already filled its quota with verified drafts

        # 3. Deterministic verification
        ver = verify_item(
            item,
            existing_hashes=existing_hashes,
            rejected_domains=rejected_domains,
            skip_http_check=offline,
        )
        if not ver.accepted:
            skipped += 1
            skip_reasons_by_source.setdefault(item.source_id, []).append(ver.reason)
            print(
                f"  [SKIP] {item.type.upper():6s} | {item.source_name[:18]:<18} | "
                f"{item.title[:44]} -> {ver.reason}"
            )
            continue

        if item.type == "tender" and getattr(item, "issuer_type", "") == "government":
            skipped += 1
            gov_reason = "skipped: government issuer"
            skip_reasons_by_source.setdefault(item.source_id, []).append(gov_reason)
            print(
                f"  [SKIP] {item.type.upper():6s} | {item.source_name[:18]:<18} | "
                f"{item.title[:44]} -> {gov_reason}"
            )
            continue

        if item.type == "tender":
            from config import classify_work_type

            wt = getattr(item, "work_type", "") or classify_work_type(item.title, item.raw_text)
            item.work_type = wt
            # JobsGhar only publishes consultancy services (firms or individuals)
            if wt != "consultancy":
                skipped += 1
                cw_reason = "skipped: not a consultancy notice"
                skip_reasons_by_source.setdefault(item.source_id, []).append(cw_reason)
                print(
                    f"  [SKIP] {item.type.upper():6s} | {item.source_name[:18]:<18} | "
                    f"{item.title[:44]} -> {cw_reason}"
                )
                continue

        notes = list(ver.confidence_notes)

        # 4. Writer & SEO (Gemini Structured Outputs; jobs/tenders/blogs skip if AI fails)
        attempt_rec: dict[str, object] | None = None
        if item.type == "blog":
            attempt_rec = {
                "topic": item.title,
                "words": [],
                "fact_check": "not run",
                "final_status": "pending",
            }
            blog_attempts.append(attempt_rec)

        written, writer_note = generate_writer_seo(item, ver.resolved_deadline_ad)
        if written is None:
            skipped += 1
            reason = writer_note or "Skipped: Gemini extraction unavailable"
            if attempt_rec is not None:
                attempt_rec["final_status"] = f"skipped ({reason})"
            skip_reasons_by_source.setdefault(item.source_id, []).append(reason)
            print(
                f"  [SKIP] {item.type.upper():6s} | {item.source_name[:18]:<18} | "
                f"{item.title[:44]} -> {reason}"
            )
            continue

        # 4b. Post-formatting quality gate
        # For blogs:
        #   - 800..1,199 words -> up to 2 expansion passes (keep existing draft, deepen thinnest sections)
        #   - < 800 words (or >= 1,200 missing sections) -> full-rewrite retry once
        quality_ok, quality_reason = verify_draft_quality(item, written)
        if item.type == "blog":
            def _blog_words(w: object) -> int:
                return len(re.findall(r"\S+", str(getattr(w, "summary_en", "") or "").strip()))

            w_count = _blog_words(written)
            print(f"  [BLOG]   | {item.title[:44]} -> attempt 1: {w_count} words")
            if attempt_rec is not None:
                cast_words = attempt_rec["words"]
                if isinstance(cast_words, list):
                    cast_words.append(f"attempt 1: {w_count} words")

            if not quality_ok and 800 <= w_count < 1200:
                for pass_no in (1, 2):
                    print(
                        f"  [EXPAND] | {item.title[:44]} -> pass {pass_no}/2 ({w_count} words)..."
                    )
                    exp_written, exp_note = expand_blog_draft(
                        item, written, feedback=quality_reason
                    )
                    if exp_written is None:
                        quality_ok = False
                        quality_reason = exp_note or quality_reason
                        break
                    written = exp_written
                    writer_note = exp_note
                    w_count = _blog_words(written)
                    print(
                        f"  [BLOG]   | {item.title[:44]} -> expansion pass {pass_no}: {w_count} words"
                    )
                    if attempt_rec is not None:
                        cast_words = attempt_rec["words"]
                        if isinstance(cast_words, list):
                            cast_words.append(f"expansion {pass_no}: {w_count} words")
                    quality_ok, quality_reason = verify_draft_quality(item, written)
                    if quality_ok:
                        break
            elif not quality_ok:
                print(
                    f"  [RETRY]  | {item.title[:44]} -> {quality_reason}; full-rewrite retry..."
                )
                retry_written, retry_note = generate_writer_seo(
                    item, ver.resolved_deadline_ad, retry_feedback=quality_reason
                )
                if retry_written is not None:
                    written = retry_written
                    writer_note = retry_note
                    w_count = _blog_words(written)
                    print(f"  [BLOG]   | {item.title[:44]} -> retry attempt: {w_count} words")
                    if attempt_rec is not None:
                        cast_words = attempt_rec["words"]
                        if isinstance(cast_words, list):
                            cast_words.append(f"retry: {w_count} words")
                    quality_ok, quality_reason = verify_draft_quality(item, written)
                else:
                    quality_ok = False
                    quality_reason = retry_note or quality_reason

        if not quality_ok:
            skipped += 1
            if attempt_rec is not None:
                attempt_rec["final_status"] = f"skipped ({quality_reason})"
            skip_reasons_by_source.setdefault(item.source_id, []).append(quality_reason)
            print(
                f"  [SKIP] {item.type.upper():6s} | {item.source_name[:18]:<18} | "
                f"{item.title[:44]} -> {quality_reason}"
            )
            continue

        # Apply verified Gemini title / company / category / tender fields (verified against page text)
        if item.type in ("job", "tender"):
            if written.extracted_title:
                item.title = written.extracted_title
            if written.extracted_company:
                item.organization = written.extracted_company
                notes = [n for n in notes if not n.startswith("Employer name not found")]
        if item.type == "job":
            if written.extracted_category:
                item.category = written.extracted_category
            if written.extracted_vacancy_count:
                item.vacancy_count = written.extracted_vacancy_count
            if written.extracted_gender:
                item.gender = written.extracted_gender
            if written.extracted_experience_years:
                item.experience_years = written.extracted_experience_years
            if written.extracted_contact_phone:
                item.contact_phone = written.extracted_contact_phone
        if item.type == "tender":
            from config import extract_tender_location

            resolved_tender_loc, loc_explicit = extract_tender_location(
                written.extracted_location or ("" if item.location == "Nepal" else item.location),
                item.title,
                item.organization,
            )
            item.location = resolved_tender_loc
            if not loc_explicit and "location not stated" not in notes:
                notes.append("location not stated")
            if written.extracted_notice_number and not item.notice_number:
                item.notice_number = written.extracted_notice_number
            if written.extracted_deadline_bs and not item.deadline_bs:
                item.deadline_bs = written.extracted_deadline_bs
            if written.extracted_deadline_ad and not ver.resolved_deadline_ad:
                dl_ad, dl_bs = normalize_ad_or_bs_date(written.extracted_deadline_ad)
                if dl_bs and not item.deadline_bs:
                    item.deadline_bs = dl_bs
                if dl_ad:
                    ver.resolved_deadline_ad = dl_ad
                    ver.has_explicit_deadline = True
                    notes = [n for n in notes if not n.startswith("No deadline stated")]

        # Never store a BS date (year >= 2070) in deadline_ad, and re-run expiry check after Gemini
        if item.type in ("job", "tender") and ver.resolved_deadline_ad:
            safe_ad, safe_bs = normalize_ad_or_bs_date(ver.resolved_deadline_ad)
            if safe_bs and not item.deadline_bs:
                item.deadline_bs = safe_bs
            ver.resolved_deadline_ad = safe_ad
            if safe_ad:
                try:
                    if date.fromisoformat(safe_ad) < today_nepal_ad():
                        skipped += 1
                        bs_tag = f" / BS {item.deadline_bs}" if item.deadline_bs else ""
                        reason = f"Expired deadline ({safe_ad}{bs_tag})"
                        skip_reasons_by_source.setdefault(item.source_id, []).append(reason)
                        print(
                            f"  [SKIP] {item.type.upper():6s} | {item.source_name[:18]:<18} | "
                            f"{item.title[:44]} -> {reason}"
                        )
                        continue
                except ValueError:
                    ver.resolved_deadline_ad = ""

        confidence = ver.confidence_score
        if item.type == "blog":
            # Accuracy & figure check for AI blog drafts (NEVER mark an AI blog draft green)
            if not item.fetched_sources:
                confidence = "red"
                if "No source - verify before publishing" not in notes:
                    notes.append("No source - verify before publishing")
                if attempt_rec is not None:
                    attempt_rec["fact_check"] = "no source"
            else:
                fig_warnings = check_blog_figures_against_sources(written.summary_en, item.fetched_sources)
                for fw in fig_warnings:
                    if fw not in notes:
                        notes.append(fw)
                confidence = "yellow"
                if attempt_rec is not None:
                    attempt_rec["fact_check"] = (
                        "ok" if not fig_warnings else f"{len(fig_warnings)} warning(s): {'; '.join(fig_warnings[:3])}"
                    )
            if attempt_rec is not None:
                attempt_rec["final_status"] = "staged (draft)"
            item.posted_at = today_nepal_ad().isoformat()
        else:
            warning_notes = [n for n in notes if not n.startswith("Posted on ")]
            if item.type == "tender" and ver.has_explicit_deadline and confidence == "red" and not any("HTTP" in n or "prior" in n for n in warning_notes):
                confidence = "green" if (item.source_trusted and len(warning_notes) == 0) else "yellow"
        if writer_note:
            notes.append(writer_note)
        if getattr(written, "text_truncated", False) or getattr(item, "source_text_truncated", False):
            trunc_note = "Text was cut, check the source page"
            if trunc_note not in notes:
                notes.append(trunc_note)

        # 5. Media extraction & optional social card (gated behind ENABLE_SOCIAL_CARDS, default false)
        logo_url = None
        cover_url = None
        social_card_url = None

        if item.type in ("job", "tender"):
            logo_url, logo_png_path, logo_note = extract_organization_logo(item, skip_http=offline)
            if logo_note:
                notes.append(logo_note)
            _, social_card_url = maybe_generate_social_card(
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
            _, social_card_url = maybe_generate_social_card(
                content_type="blog",
                title=item.title,
                organization=item.organization,
                location=item.location,
                deadline_ad="",
                slug=written.slug,
            )

        clean_source_url = normalize_url(item.source_url) or item.source_url
        resolved_bs = item.deadline_bs or (ad_to_bs_iso(ver.resolved_deadline_ad) if ver.resolved_deadline_ad else None)
        first_seen_utc = datetime.now(timezone.utc).isoformat(timespec="seconds")
        draft = DraftDocument(
            type=item.type,
            status="draft" if item.type == "blog" else "pending",
            confidence_score=confidence,  # type: ignore[arg-type]
            confidence_notes=notes,
            source_url=clean_source_url,
            source_name=item.source_name,
            dedupe_hash=ver.dedupe_hash,
            title=item.title,
            organization=item.organization,
            location=item.location,
            category=item.category,
            posted_at=item.posted_at or None,
            first_seen_at=first_seen_utc,
            deadline_ad=ver.resolved_deadline_ad,
            deadline_bs=resolved_bs,
            summary_en=written.summary_en,
            summary_np=written.summary_np,
            requirements=written.requirements,
            requirements_text=written.requirements_text,
            about_company=written.about_company or None,
            job_type=None if item.type == "tender" else (item.job_type or None),
            experience_level=None if item.type == "tender" else (item.experience_level or None),
            skills=None if item.type == "tender" else written.skills,
            vacancy_count=item.vacancy_count or None,
            gender=item.gender or None,
            experience_years=item.experience_years or None,
            salary=item.salary or None,
            notice_number=written.reference_number or item.notice_number or None,
            estimated_budget=item.estimated_budget or None,
            how_to_apply=written.how_to_apply,
            apply_url=written.apply_url or None,
            apply_via_portal=written.apply_via_portal,
            document_links=written.document_links,
            reference_links=written.reference_links,
            reference_number=written.reference_number or None,
            notice_subtype=written.notice_subtype or None,
            application_email=written.application_email or None,
            closing_time=written.closing_time or None,
            issuing_organization=written.issuing_organization or None,
            issuer_type=written.issuer_type or item.issuer_type or None,
            work_type=written.work_type or item.work_type or None,
            apply_route=written.apply_route or item.apply_route or "none",
            priority_rank=int(written.priority_rank or item.priority_rank or 3),
            access_note=written.access_note or None,
            missing_apply_url=written.missing_apply_url,
            missing_docs=written.missing_docs,
            missing_ref_no=written.missing_ref_no,
            contact_phone=item.contact_phone or None,
            seo_title=written.seo_title,
            meta_description=written.meta_description,
            slug=written.slug,
            keywords=written.keywords,
            logo_url=logo_url,
            cover_image_url=cover_url,
            social_card_url=social_card_url,
            social_caption_fb="",
            social_caption_tg="",
        )

        if not dry_run:
            write_draft_to_firestore(draft)

        existing_hashes.add(ver.dedupe_hash)
        existing_hashes.add(compute_dedupe_hash(item.title, item.organization, ver.resolved_deadline_ad))
        if item.type != "blog":
            loose = compute_loose_hash(item.title, item.organization)
            if loose:
                existing_hashes.add(loose)  # same vacancy on another portal later in this run
        if item.type == "blog":
            blogs_staged_this_run += 1
        else:
            accepted_per_source[item.source_id] = accepted_per_source.get(item.source_id, 0) + 1
        staged_drafts.append(draft)

        if item.source_id in stats_by_id:
            stats_by_id[item.source_id].drafts_created += 1

    # Annotate sources whose candidates were all skipped by verifier
    for sid, reasons in skip_reasons_by_source.items():
        st = stats_by_id.get(sid)
        if st and st.drafts_created == 0 and not st.last_error:
            st.last_error = f"Filtered: {reasons[0]}"

    # Sort staged_drafts by priority_rank (1=direct, 2=portal, 3=none) before saving latest_drafts.json
    staged_drafts.sort(key=lambda d: int(getattr(d, "priority_rank", 3) or 3))

    # Save local JSON snapshots
    out_json = OUTPUT_DIR / "latest_drafts.json"
    out_json.write_text(
        json.dumps([d.model_dump(exclude_none=True) for d in staged_drafts], indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    stats_json = OUTPUT_DIR / "source_stats.json"
    stats_json.write_text(
        json.dumps([s.model_dump(exclude_none=True) for s in source_stats], indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    jobs_count = sum(1 for d in staged_drafts if d.type == "job")
    tenders_count = sum(1 for d in staged_drafts if d.type == "tender")
    blogs_count = sum(1 for d in staged_drafts if d.type == "blog")

    stats_synced = 0
    if not dry_run and source_stats:
        try:
            write_source_stats_to_firestore(source_stats)
            stats_synced = len(source_stats)
        except Exception as exc:
            print(
                f"WARNING: could not save source stats ({exc}). "
                "Drafts were saved. If the error is 403, publish firestore.rules in Firebase Console."
            )

    # Compute median age in hours per source from discovered items' posted_at
    now_utc = datetime.now(timezone.utc)
    ages_by_source: dict[str, list[float]] = {}
    for it in scout_items:
        if it.posted_at:
            try:
                p_dt = datetime.fromisoformat(it.posted_at[:10]).replace(tzinfo=timezone.utc)
                age_h = max(0.0, (now_utc - p_dt).total_seconds() / 3600.0)
                ages_by_source.setdefault(it.source_id, []).append(age_h)
            except ValueError:
                pass

    def _median_age_str(sid: str) -> str:
        vals = sorted(ages_by_source.get(sid, []))
        if not vals:
            return "-"
        mid = len(vals) // 2
        med = vals[mid] if len(vals) % 2 == 1 else (vals[mid - 1] + vals[mid]) / 2.0
        return f"{med:.1f}"

    # Print per-source diagnostic report (including kept, skipped as old, no posting date, median age)
    print("\n=== Per-Source Run Report ===")
    print(
        f"{'TIER':<4} | {'SOURCE':<24} | {'HTTP':<4} | {'RAW':>4} | "
        f"{'KEPT':>4} | {'OLD':>4} | {'NODATE':>6} | {'MED(H)':>6} | {'DRAFTS':>6} | STATUS / ERROR"
    )
    print("-" * 128)
    jt_sources_with_date = 0
    jt_sources_total = 0
    for s in source_stats:
        if s.type in ("job", "tender") and s.enabled:
            jt_sources_total += 1
            if (s.links_found > s.no_posted_date) or s.skipped_old > 0:
                jt_sources_with_date += 1
        status_note = s.last_error if s.last_error else f"OK ({s.discovery_method})"
        print(
            f"T{s.tier:<3} | {s.name[:24]:<24} | {s.http_status:<4} | {s.raw_links:>4} | "
            f"{s.links_found:>4} | {s.skipped_old:>4} | {s.no_posted_date:>6} | {_median_age_str(s.source_id):>6} | {s.drafts_created:>6} | {status_note[:36]}"
        )
    print("-" * 128)
    print(f"Posting dates readable on {jt_sources_with_date}/{jt_sources_total} active job/tender sources.")

    if skip_reasons_by_source:
        print("\n=== Why items were skipped (per source) ===")
        for sid, reasons in skip_reasons_by_source.items():
            tally: dict[str, int] = {}
            for r in reasons:
                key = r.split("(")[0].strip()
                tally[key] = tally.get(key, 0) + 1
            print(f"  {sid:<18} " + "; ".join(f"{k} x{v}" for k, v in tally.items()))

    blog_report = get_last_blog_topic_report()
    if blog_report:
        writable_rows = [r for r in blog_report if r.get("writable")]
        non_writable_rows = [r for r in blog_report if not r.get("writable")]
        ordered_rows = writable_rows[:10] + non_writable_rows[:10]
        print(
            f"\n=== Blog Topic Sources ({len(writable_rows)} writable / {len(blog_report)} evaluated) ==="
        )
        print(f"{'TOPIC':<48} | {'SOURCES':>7} | {'CHARS':>6} | WRITABLE")
        print("-" * 78)
        for row in ordered_rows:
            print(
                f"{str(row['topic'])[:48]:<48} | {int(row['sources_found']):>7} | "
                f"{int(row['chars']):>6} | {'yes' if row['writable'] else 'no'}"
            )
            for fail in row.get("failures", []):
                print(f"    ! failed URL: {fail}")
        print("-" * 78)

    if only_blogs or blog_attempts:
        print("\n=== Blog Attempts Report ===")
        if not blog_attempts:
            print("  No blog attempts this run.")
        for rec in blog_attempts:
            words_list = rec.get("words") if isinstance(rec.get("words"), list) else []
            words_str = " -> ".join(str(x) for x in words_list) if words_list else "none"
            print(f"  - Topic: {rec.get('topic')}")
            print(f"    Words per attempt: {words_str}")
            print(f"    Fact check: {rec.get('fact_check')}")
            print(f"    Final status: {rec.get('final_status')}")

    needs_source = list_blog_topics_needing_source()
    if needs_source:
        print(f"\n=== Blog Topics: Needs source material ({len(needs_source)}) ===")
        for topic_title, ref_path in needs_source:
            print(f"  - {topic_title}  ->  {ref_path}")

    if verbose:
        print("\n=== Verbose: sample of links seen per source ===")
        for st in source_stats:
            if st.debug_samples:
                print(f"  [{st.source_id}] http={st.http_status} raw_links={st.raw_links}")
                for u in st.debug_samples[:12]:
                    print(f"      {u}")

    # Print staged drafts summary table
    print("\n=== Staging Run Summary ===")
    print(f"{'TYPE':<8} | {'CONF':<6} | {'DEADLINE':<10} | {'TITLE':<44} | SOURCE")
    print("-" * 110)
    for d in staged_drafts:
        print(
            f"{d.type.upper():<8} | {d.confidence_score.upper():<6} | {(d.deadline_ad or 'Editorial'):<10} | "
            f"{d.title[:44]:<44} | {d.source_name}"
        )
    print("-" * 110)
    skilled_field_count = sum(
        1
        for d in staged_drafts
        if d.type == "job" and normalize_job_category(d.category) == "Skilled & Field"
    )
    print(f"Skilled & Field drafts this run: {skilled_field_count}")
    print(
        f"Staged: {len(staged_drafts)} | Skipped: {skipped} | "
        f"Drafts JSON: {out_json} | Stats JSON: {stats_json} | "
        f"Firestore write: {'SKIPPED (--dry-run)' if dry_run else 'WRITTEN'}"
    )
    if not dry_run:
        try:
            write_newsroom_run_to_firestore(
                mode=mode,
                only_blogs=only_blogs,
                jobs_staged=jobs_count,
                tenders_staged=tenders_count,
                blogs_staged=blogs_count,
                total_staged=len(staged_drafts),
                skipped=skipped,
            )
        except Exception as exc:
            print(
                f"WARNING: could not save newsroom run status ({exc}). "
                "Drafts were saved. If the error is 403, publish firestore.rules in Firebase Console."
            )
        print(
            f"Firestore sync complete: {jobs_count} jobs, {tenders_count} tenders, "
            f"{blogs_count} blogs upserted ({stats_synced} source stats synced)"
        )

    step_summary_path = os.getenv("GITHUB_STEP_SUMMARY", "").strip()
    if step_summary_path:
        try:
            subtype_counts: dict[str, int] = {}
            route_counts: dict[str, int] = {"direct": 0, "portal": 0, "none": 0}
            for d in staged_drafts:
                if d.type == "tender":
                    st_k = (d.notice_subtype or "other").lower()
                    subtype_counts[st_k] = subtype_counts.get(st_k, 0) + 1
                rt = (getattr(d, "apply_route", "none") or "none").lower()
                route_counts[rt] = route_counts.get(rt, 0) + 1

            skip_tally: dict[str, int] = {
                "government issuer": 0,
                "construction/civil works": 0,
                "expired": 0,
                "duplicate": 0,
                "no apply route": 0,
                "other": 0,
            }
            for reasons in skip_reasons_by_source.values():
                for r in reasons:
                    rl = r.lower()
                    if "government issuer" in rl:
                        skip_tally["government issuer"] += 1
                    elif "construction/civil works" in rl or "civil_works" in rl:
                        skip_tally["construction/civil works"] += 1
                    elif "expired" in rl:
                        skip_tally["expired"] += 1
                    elif "duplicate" in rl:
                        skip_tally["duplicate"] += 1
                    elif "apply" in rl:
                        skip_tally["no apply route"] += 1
                    else:
                        skip_tally["other"] += 1

            sub_str = ", ".join(f"{k}: {v}" for k, v in sorted(subtype_counts.items())) or "none"
            lines = [
                "### JobsGhar Newsroom Run Summary",
                f"- **Staged ({len(staged_drafts)})**: Jobs={jobs_count}, Tender-notices={tenders_count} ({sub_str}), Blogs={blogs_count}",
                f"- **By apply_route**: direct={route_counts.get('direct', 0)}, portal={route_counts.get('portal', 0)}, none={route_counts.get('none', 0)}",
                f"- **Skipped ({skipped})**: government issuer={skip_tally['government issuer']}, construction/civil works={skip_tally['construction/civil works']}, expired={skip_tally['expired']}, duplicate={skip_tally['duplicate']}, no apply route={skip_tally['no apply route']}, other={skip_tally['other']}",
            ]
            with open(step_summary_path, "a", encoding="utf-8") as sfh:
                sfh.write("\n".join(lines) + "\n")
        except Exception:
            pass

    return staged_drafts


def main() -> None:
    parser = argparse.ArgumentParser(description="Run the JobsGhar Newsroom Staging Pipeline.")
    group = parser.add_mutually_exclusive_group()
    group.add_argument(
        "--test",
        action="store_true",
        help="Test mode: up to 3 verified drafts per source across all tiers.",
    )
    group.add_argument(
        "--prod",
        action="store_true",
        help="Production mode: up to 6 verified drafts per source across all tiers.",
    )
    parser.add_argument(
        "--per-source",
        type=int,
        default=None,
        help="Override max candidate listings fetched per source.",
    )
    parser.add_argument(
        "--only",
        default="",
        help="Comma-separated source ids to run (e.g. --only merojob,jobsnepal) to debug a single portal.",
    )
    parser.add_argument(
        "--only-blogs",
        action="store_true",
        help="Run only blog topic scouting and drafting without scanning job/tender portals.",
    )
    parser.add_argument(
        "--max-blogs",
        type=int,
        default=None,
        help="Override MAX_BLOGS_PER_DAY for this run (e.g. --max-blogs 2).",
    )
    parser.add_argument(
        "--verbose",
        action="store_true",
        help="Print sample links and rejected non-listing pages for each source.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Generate cards & JSON locally without writing to Firestore.",
    )
    parser.add_argument(
        "--offline",
        action="store_true",
        help="Use offline fixtures and skip live HTTP checks.",
    )
    args = parser.parse_args()

    mode = "prod" if args.prod else "test"
    run_pipeline(
        mode=mode,
        dry_run=args.dry_run,
        offline=args.offline,
        per_source=args.per_source,
        only={x.strip() for x in args.only.split(",") if x.strip()} or None,
        verbose=args.verbose,
        only_blogs=args.only_blogs,
        max_blogs=args.max_blogs,
    )


if __name__ == "__main__":
    main()

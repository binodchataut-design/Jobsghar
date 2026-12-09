"""Expiry agent: marks live jobs and tenders whose deadline_ad / closingDate has passed as `expired`."""

from __future__ import annotations

import argparse
from datetime import date

from config import get_firestore_client, today_nepal_ad


def run_expiry(dry_run: bool = False) -> dict[str, int]:
    today = today_nepal_ad()
    stats = {"jobs_checked": 0, "jobs_expired": 0, "tenders_checked": 0, "tenders_expired": 0}

    if dry_run:
        print(f"[expiry] Dry-run mode (today Nepal AD = {today.isoformat()}); skipping Firestore writes.")
        return stats

    from firebase_admin import firestore  # type: ignore

    db = get_firestore_client()

    # Check live published jobs
    for doc_snap in db.collection("jobs").where("status", "==", "published").stream():
        stats["jobs_checked"] += 1
        data = doc_snap.to_dict() or {}
        dl = str(data.get("deadline", "")).strip()
        try:
            if dl and date.fromisoformat(dl) < today:
                doc_snap.reference.update(
                    {"status": "expired", "updatedAt": firestore.SERVER_TIMESTAMP}
                )
                stats["jobs_expired"] += 1
                print(f"  [job expired] {doc_snap.id} ({data.get('title')}) — deadline {dl}")
        except ValueError:
            continue

    # Check live published tenders
    for doc_snap in db.collection("tenders").where("status", "==", "published").stream():
        stats["tenders_checked"] += 1
        data = doc_snap.to_dict() or {}
        dl = str(data.get("closingDate", "")).strip()
        try:
            if dl and date.fromisoformat(dl) < today:
                doc_snap.reference.update(
                    {"status": "expired", "updatedAt": firestore.SERVER_TIMESTAMP}
                )
                stats["tenders_expired"] += 1
                print(f"  [tender expired] {doc_snap.id} ({data.get('title')}) — closing {dl}")
        except ValueError:
            continue

    print(
        f"[expiry] Done: jobs expired {stats['jobs_expired']}/{stats['jobs_checked']}, "
        f"tenders expired {stats['tenders_expired']}/{stats['tenders_checked']}"
    )
    return stats


def main() -> None:
    parser = argparse.ArgumentParser(description="Expire past-deadline jobs and tenders in Firestore.")
    parser.add_argument("--dry-run", action="store_true", help="Do not write to Firestore.")
    args = parser.parse_args()
    run_expiry(dry_run=args.dry_run)


if __name__ == "__main__":
    main()

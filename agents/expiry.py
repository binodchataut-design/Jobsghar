"""Expiry agent: marks live jobs and tenders whose deadline_ad / closingDate has passed as `expired`."""

from __future__ import annotations

import argparse
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from config import get_firestore_client, today_nepal_ad


def run_expiry(dry_run: bool = False) -> dict[str, int]:
    today = today_nepal_ad()
    stats = {"jobs_checked": 0, "jobs_expired": 0, "tenders_checked": 0, "tenders_expired": 0}

    if dry_run:
        print(f"[expiry] Dry-run mode (today Nepal AD = {today.isoformat()}); skipping Firestore writes.")
        return stats

    db = get_firestore_client()

    def _is_permission_error(exc: Exception) -> bool:
        msg = str(exc)
        return "403" in msg or "PERMISSION_DENIED" in msg or "Missing or insufficient permissions" in msg

    try:
        # Check live published jobs
        for doc_id, data in db.list_documents("jobs"):
            if data.get("status") != "published":
                continue
            stats["jobs_checked"] += 1
            dl = str(data.get("deadline", "")).strip()
            try:
                if dl and date.fromisoformat(dl) < today:
                    db.patch_document(
                        "jobs",
                        doc_id,
                        {"status": "expired"},
                        server_timestamp_fields=["updatedAt"],
                    )
                    stats["jobs_expired"] += 1
                    print(f"  [job expired] {doc_id} ({data.get('title')}) — deadline {dl}")
            except ValueError:
                continue

        # Check live published tenders
        for doc_id, data in db.list_documents("tenders"):
            if data.get("status") != "published":
                continue
            stats["tenders_checked"] += 1
            dl = str(data.get("closingDate", "")).strip()
            try:
                if dl and date.fromisoformat(dl) < today:
                    db.patch_document(
                        "tenders",
                        doc_id,
                        {"status": "expired"},
                        server_timestamp_fields=["updatedAt"],
                    )
                    stats["tenders_expired"] += 1
                    print(f"  [tender expired] {doc_id} ({data.get('title')}) — closing {dl}")
            except ValueError:
                continue
    except Exception as exc:
        if _is_permission_error(exc):
            print(
                f"WARNING: expiry check could not update Firestore ({exc}). "
                "If the error is 403, publish firestore.rules in Firebase Console."
            )
            return stats
        raise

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

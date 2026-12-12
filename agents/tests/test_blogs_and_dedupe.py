import scout
from config import ScoutItem, compute_dedupe_hash, compute_loose_hash
from verifier import verify_item


def test_blog_topics_rotate_after_first_run(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.setattr(
        scout,
        "load_local_blog_reference",
        lambda topic, *args, **kw: [
            {
                "url": "https://psc.gov.np/reference",
                "title": topic,
                "fetched_at": "2026-12-11",
                "text": f"Official reference notes for {topic}. " * 50,
                "local_file": "agents/references/mock.md",
            }
        ],
    )
    first, _ = scout.scout_blog_topics(max_items=3, skip_http=True)
    taken = {compute_dedupe_hash(i.title, "JobsGhar Editorial", "") for i in first}
    second, _ = scout.scout_blog_topics(max_items=3, skip_http=True, existing_hashes=taken)
    assert len(first) == 3 and len(second) == 3
    assert not ({i.title for i in first} & {i.title for i in second})   # old code returned the same 2 forever


def test_blog_pool_exhaustion_is_reported(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    cfg = scout.load_sources_config()
    taken = {compute_dedupe_hash(t["topic"], "JobsGhar Editorial", "") for t in cfg["blog_topics"]}
    items, stats = scout.scout_blog_topics(max_items=3, skip_http=True, existing_hashes=taken)
    assert items == []


def _job(**kw):
    base = dict(type="job", title="Senior Accountant", organization="Himal Finance Pvt. Ltd.",
                source_url="https://merojob.com/senior-accountant-481", source_name="MeroJob",
                source_id="merojob", raw_text="Apply before the deadline. Qualification and experience required." * 5,
                deadline_ad="2099-12-31", detail_fetched=True)
    base.update(kw)
    return ScoutItem(**base)


def test_same_job_on_another_portal_is_a_duplicate():
    a = _job()
    existing = {compute_loose_hash(a.title, a.organization)}
    b = _job(organization="Himal Finance Private Limited", source_url="https://jobsnepal.com/x-9",
             source_id="jobsnepal", deadline_ad="2099-12-20")
    r = verify_item(b, existing_hashes=existing, rejected_domains={}, skip_http_check=True)
    assert not r.accepted and "another source" in r.reason


def test_generic_employer_does_not_collide():
    assert compute_loose_hash("Accountant", "Nepal Employer") == ""
    assert compute_loose_hash("Accountant", "ABC Traders") != compute_loose_hash("Accountant", "XYZ Bank")


def test_expired_labelled_deadline_rejected_but_unknown_deadline_kept():
    r = verify_item(_job(deadline_ad="2020-01-01"), existing_hashes=set(), rejected_domains={}, skip_http_check=True)
    assert not r.accepted and "Expired" in r.reason
    r2 = verify_item(_job(deadline_ad=""), existing_hashes=set(), rejected_domains={}, skip_http_check=True)
    assert r2.accepted and r2.confidence_score == "red" and r2.resolved_deadline_ad == ""
    assert any("No deadline stated" in n for n in r2.confidence_notes)

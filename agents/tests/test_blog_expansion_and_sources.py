from __future__ import annotations

from pathlib import Path
import sys

AGENTS_DIR = Path(__file__).resolve().parents[1]
if str(AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(AGENTS_DIR))

import run_pipeline
import scout
import verifier
from config import ScoutItem
from writer_seo import WriterSeoOutput


def _make_blog_body(word_count: int, *, with_all_sections: bool = True) -> str:
    if not with_all_sections:
        return " ".join(["word"] * word_count)
    header = (
        "This guide helps Nepal job seekers prepare step by step.\n\n"
        "## Key Points\n- Point one\n- Point two\n- Point three\n- Point four\n\n"
        "## Step-by-Step Guide\nFollow these steps carefully.\n\n"
        "## Example: Kathmandu Applicant\nA realistic example for Nepal.\n\n"
        "## Common Mistakes and How to Avoid Them\nAvoid skipping documents.\n\n"
        "## Checklist\n- Check eligibility\n- Submit on time\n\n"
        "## Frequently Asked Questions\n### How do I apply?\nApply online.\n\n"
        "## Next Step\n[Browse Verified Jobs](/jobs)\n\n"
        "## Sources\n- [Official Notice](https://psc.gov.np/notice)\nInformation checked on 2026-12-12\n\n"
    )
    existing_words = len(header.split())
    extra = max(0, word_count - existing_words)
    return header + " ".join(["detail"] * extra)


def _blog_item(title: str = "Lok Sewa Preparation Guide") -> ScoutItem:
    return ScoutItem(
        type="blog",
        source_id="merojob-blog",
        title=title,
        organization="JobsGhar Editorial",
        location="Nepal",
        category="Lok Sewa",
        source_url="https://psc.gov.np/notice",
        source_name="JobsGhar Editorial Scout",
        source_trusted=True,
        fetched_sources=[
            {
                "url": "https://psc.gov.np/notice",
                "title": "PSC Notice",
                "text": "Official PSC syllabus details. " * 80,
                "fetched_on": "2026-12-12",
                "kind": "web",
            }
        ],
    )


def test_expansion_trigger_range_800_to_1199_vs_full_rewrite_under_800(monkeypatch, tmp_path):
    monkeypatch.setattr(run_pipeline, "OUTPUT_DIR", tmp_path)
    monkeypatch.setattr(
        run_pipeline,
        "load_existing_state",
        lambda dry_run=True: verifier.ExistingState(
            hashes=set(), source_urls=set(), rejected_domains={}, blogs_created_today=0, blog_category_counts={}
        ),
    )
    monkeypatch.setattr(run_pipeline, "generate_blog_cover_image", lambda item: (None, None, None))
    monkeypatch.setattr(run_pipeline, "maybe_generate_social_card", lambda **kw: (None, None))
    monkeypatch.setattr(run_pipeline, "check_blog_figures_against_sources", lambda *a, **kw: [])
    monkeypatch.setattr(run_pipeline, "list_blog_topics_needing_source", lambda: [])

    # Case 1: 950 words -> triggers expansion pass (not full rewrite) and reaches 1,350 words
    calls = {"generate": 0, "expand": 0}
    monkeypatch.setattr(run_pipeline, "run_scout", lambda **kw: ([_blog_item("Blog 950 Words")], []))

    def fake_gen_950(item, dl, retry_feedback=""):
        calls["generate"] += 1
        return WriterSeoOutput(
            summary_en=_make_blog_body(950),
            seo_title="Blog 950",
            meta_description="Desc",
            slug="blog-950",
        ), None

    def fake_expand(item, existing, feedback=""):
        calls["expand"] += 1
        target = 1050 if calls["expand"] == 1 else 1350
        return WriterSeoOutput(
            summary_en=_make_blog_body(target),
            seo_title="Blog 950",
            meta_description="Desc",
            slug="blog-950",
        ), None

    monkeypatch.setattr(run_pipeline, "generate_writer_seo", fake_gen_950)
    monkeypatch.setattr(run_pipeline, "expand_blog_draft", fake_expand)
    staged = run_pipeline.run_pipeline(mode="test", dry_run=True, offline=True)
    assert calls["generate"] == 1
    assert calls["expand"] == 2
    assert len(staged) == 1

    # Case 2: 650 words (< 800) -> triggers full-rewrite retry, NOT expand_blog_draft
    calls2 = {"generate": 0, "expand": 0}
    monkeypatch.setattr(run_pipeline, "run_scout", lambda **kw: ([_blog_item("Blog 650 Words")], []))

    def fake_gen_650(item, dl, retry_feedback=""):
        calls2["generate"] += 1
        words = 650 if calls2["generate"] == 1 else 1300
        return WriterSeoOutput(
            summary_en=_make_blog_body(words),
            seo_title="Blog 650",
            meta_description="Desc",
            slug="blog-650",
        ), None

    def fake_expand_fail(item, existing, feedback=""):
        calls2["expand"] += 1
        return None, "should not be called for < 800 words"

    monkeypatch.setattr(run_pipeline, "generate_writer_seo", fake_gen_650)
    monkeypatch.setattr(run_pipeline, "expand_blog_draft", fake_expand_fail)
    staged2 = run_pipeline.run_pipeline(mode="test", dry_run=True, offline=True)
    assert calls2["generate"] == 2
    assert calls2["expand"] == 0
    assert len(staged2) == 1


def test_official_blog_allowlist_accept_and_reject(tmp_path):
    domains_file = tmp_path / "blog_source_domains.txt"
    domains_file.write_text("# comment\npsc.gov.np\nnrb.org.np\nilo.org\ncustom-official.edu.np\n", encoding="utf-8")
    allowlist = scout.load_blog_source_allowlist(domains_file)

    assert scout.is_official_blog_domain("https://www.psc.gov.np/syllabus", allowlist)
    assert scout.is_official_blog_domain("https://ministry.gov.np/notice", allowlist)
    assert scout.is_official_blog_domain("https://nrb.org.np/policy", allowlist)
    assert scout.is_official_blog_domain("https://ilo.org/nepal", allowlist)
    assert scout.is_official_blog_domain("https://custom-official.edu.np/guide", allowlist)
    assert not scout.is_official_blog_domain("https://random-career-blog.com/article", allowlist)
    assert not scout.is_official_blog_domain("https://merojob.com/blog/tips", allowlist)


def test_blog_source_links_txt_parsing_and_unofficial_flag(tmp_path):
    links_file = tmp_path / "blog_source_links.txt"
    links_file.write_text(
        "# comment line\n"
        "ATS-Friendly CV Writing in Nepal | https://example-hr.com/ats-guide\n"
        "lok-sewa-cv | https://psc.gov.np/cv-format\n"
        "bad line without pipe\n"
        "invalid url | ftp://example.com/file\n",
        encoding="utf-8",
    )
    parsed = scout.load_blog_source_links(links_file)
    assert "https://example-hr.com/ats-guide" in parsed["ats-friendly cv writing in nepal"]
    assert "https://psc.gov.np/cv-format" in parsed["lok-sewa-cv"]

    class FakeFetcher:
        def get(self, url, render=False):
            if url.endswith("/robots.txt"):
                return (200, "User-agent: *\nAllow: /\n", None)
            if "example-hr.com" in url:
                return (200, "<html><head><title>ATS Guide</title></head><body><main>" + ("ATS resume tips. " * 120) + "</main></body></html>", None)
            return (404, "", "Not found")

    sources, failures = scout._fetch_blog_reference_sources(
        ["https://random-unlisted.com/page", "https://example-hr.com/ats-guide"],
        FakeFetcher(),  # type: ignore[arg-type]
        skip_http=False,
        allowlist={"psc.gov.np"},
        manual_urls={"https://example-hr.com/ats-guide"},
    )
    assert len(sources) == 1
    assert sources[0]["url"] == "https://example-hr.com/ats-guide"
    assert sources[0]["unofficial"] == "true"
    assert any("not on allowlist" in f for f in failures)


def test_1500_char_source_rule_and_auto_save(monkeypatch, tmp_path):
    auto_dir = tmp_path / "auto"
    monkeypatch.setattr(scout, "AUTO_REFERENCES_DIR", auto_dir)
    monkeypatch.setattr(scout, "REFERENCES_DIR", tmp_path)
    monkeypatch.setattr(scout, "BLOG_SOURCE_LINKS_PATH", tmp_path / "links.txt")
    monkeypatch.setattr(
        scout,
        "load_sources_config",
        lambda *a, **kw: {
            "blog_discovery_sources": [{"id": "merojob-blog", "name": "MeroJob Blog", "url": "https://merojob.com/blog/", "enabled": True}],
            "blog_topics": [
                {
                    "topic": "Short Source Topic",
                    "slug": "short-source-topic",
                    "category": "Career Advice",
                    "reference_urls": ["https://psc.gov.np/short"],
                },
                {
                    "topic": "Long Source Topic",
                    "slug": "long-source-topic",
                    "category": "Career Advice",
                    "reference_urls": ["https://psc.gov.np/long"],
                },
            ],
        },
    )

    class FakeFetcher:
        def get(self, url, render=False):
            if url.endswith("/robots.txt"):
                return (200, "User-agent: *\nAllow: /\n", None)
            if url.endswith("/short"):
                return (200, "<html><body><main>Short official note with only 400 characters. " + ("x" * 350) + "</main></body></html>", None)
            if url.endswith("/long"):
                return (200, "<html><body><main>Detailed official PSC rules and syllabus. " + ("y" * 1650) + "</main></body></html>", None)
            return (404, "", "404")

        def close(self):
            pass

    items, _ = scout.scout_blog_topics(max_items=5, skip_http=False, fetcher=FakeFetcher())  # type: ignore[arg-type]
    assert [i.title for i in items] == ["Long Source Topic"]
    assert (auto_dir / "long-source-topic.md").is_file()
    assert not (auto_dir / "short-source-topic.md").exists()

    report = {r["slug"]: r for r in scout.get_last_blog_topic_report()}
    assert report["short-source-topic"]["writable"] is False
    assert report["long-source-topic"]["writable"] is True
    assert report["long-source-topic"]["chars"] >= 1500


def test_is_created_today_nepal_ignores_old_created_at_even_with_today_posted_at_and_ignores_rejected(monkeypatch):
    from datetime import date

    monkeypatch.setattr(verifier, "today_nepal_ad", lambda: date(2026, 12, 12))

    # Previous run's blog with posted_at updated to today must NOT count when created_at is yesterday
    assert not verifier._is_created_today_nepal(
        {"created_at": "2026-12-11T10:00:00Z", "posted_at": "2026-12-12"},
        "2026-12-12",
    )
    # Created today in Nepal time (UTC+05:45): 2026-12-11T19:00:00Z == 2026-12-12T00:45 NPT
    assert verifier._is_created_today_nepal(
        {"created_at": "2026-12-11T19:00:00Z", "posted_at": "2026-12-11"},
        "2026-12-12",
    )

    class FakeDb:
        def list_documents(self, collection: str):
            if collection == "drafts":
                return [
                    ("b-old", {"type": "blog", "status": "draft", "title": "Old Draft", "created_at": "2026-12-10T06:00:00Z", "posted_at": "2026-12-12"}),
                    ("b-rej", {"type": "blog", "status": "rejected", "title": "Rejected Today", "created_at": "2026-12-12T03:00:00Z"}),
                    ("b-ok", {"type": "blog", "status": "draft", "title": "Today Draft", "created_at": "2026-12-12T02:00:00Z"}),
                ]
            return []

    monkeypatch.setattr(verifier, "get_firestore_client", lambda: FakeDb())
    state = verifier.load_existing_state(dry_run=False)
    assert state.blogs_created_today == 1
    assert state.todays_blog_drafts == ["Today Draft [draft]"]


def test_only_blogs_cap_reached_prints_message_and_readiness_table_and_max_blogs_overrides(monkeypatch, tmp_path, capsys):
    monkeypatch.setattr(run_pipeline, "OUTPUT_DIR", tmp_path)
    monkeypatch.setattr(run_pipeline, "write_source_stats_to_firestore", lambda *a, **kw: None)
    monkeypatch.setattr(run_pipeline, "write_newsroom_run_to_firestore", lambda *a, **kw: None)
    monkeypatch.setattr(run_pipeline, "list_blog_topics_needing_source", lambda: [])
    monkeypatch.setattr(
        run_pipeline,
        "load_existing_state",
        lambda dry_run=True: verifier.ExistingState(
            hashes=set(),
            source_urls=set(),
            rejected_domains={},
            blogs_created_today=1,
            todays_blog_drafts=["Existing Today Blog [draft]"],
            blog_category_counts={},
        ),
    )
    monkeypatch.setattr(
        scout,
        "load_sources_config",
        lambda *a, **kw: {
            "blog_discovery_sources": [{"id": "merojob-blog", "name": "MeroJob Blog", "url": "https://merojob.com/blog/", "enabled": True}],
            "blog_topics": [
                {"topic": "Ready Topic", "slug": "ready-topic", "category": "Career Advice", "reference_urls": []},
            ],
        },
    )
    monkeypatch.setattr(
        scout,
        "load_local_blog_reference",
        lambda topic, slug="", references_dir=None: [
            {"url": "https://psc.gov.np/doc", "title": topic, "text": "Official text. " * 150, "fetched_on": "2026-12-12", "kind": "local"}
        ]
        if slug == "ready-topic" and references_dir is None
        else [],
    )
    monkeypatch.setenv("MAX_BLOGS_PER_DAY", "1")

    # 1. Capped run (1/1): prints cap-reached message AND topic readiness table
    staged = run_pipeline.run_pipeline(mode="test", dry_run=True, offline=True, only_blogs=True)
    out = capsys.readouterr().out
    assert staged == []
    assert "Blog limit reached for today (1/1)." in out
    assert "Existing Today Blog [draft]" in out
    assert "--max-blogs 2" in out
    assert "=== Blog Topic Sources (1 writable / 1 evaluated) ===" in out
    assert "Ready Topic" in out

    # 2. Override with max_blogs=2: bypasses 1/1 cap and writes 1 blog
    monkeypatch.setattr(run_pipeline, "generate_blog_cover_image", lambda item: (None, None, None))
    monkeypatch.setattr(run_pipeline, "maybe_generate_social_card", lambda **kw: (None, None))
    monkeypatch.setattr(run_pipeline, "check_blog_figures_against_sources", lambda *a, **kw: [])
    monkeypatch.setattr(
        run_pipeline,
        "generate_writer_seo",
        lambda item, dl, retry_feedback="": (
            WriterSeoOutput(summary_en=_make_blog_body(1300), seo_title="Ready Topic", meta_description="Desc", slug="ready-topic"),
            None,
        ),
    )
    staged_override = run_pipeline.run_pipeline(mode="test", dry_run=True, offline=True, only_blogs=True, max_blogs=2)
    out2 = capsys.readouterr().out
    assert len(staged_override) == 1
    assert "=== Blog Attempts Report ===" in out2
    assert "Fact check: ok" in out2
    assert "Final status: staged (draft)" in out2


def test_status_write_and_expiry_403_warn_without_crashing(monkeypatch, tmp_path, capsys):
    import expiry
    from config import SourceRunStat

    monkeypatch.setattr(run_pipeline, "OUTPUT_DIR", tmp_path)
    monkeypatch.setattr(run_pipeline, "list_blog_topics_needing_source", lambda: [])
    monkeypatch.setattr(
        run_pipeline,
        "load_existing_state",
        lambda dry_run=True: verifier.ExistingState(),
    )
    monkeypatch.setattr(
        run_pipeline,
        "run_scout",
        lambda **kw: (
            [],
            [
                SourceRunStat(
                    source_id="merojob",
                    name="MeroJob",
                    tier=2,
                    type="job",
                    url="https://merojob.com",
                    enabled=True,
                )
            ],
        ),
    )

    def raise_403_stats(*a, **kw):
        raise RuntimeError("Firestore WRITE failed on agent_source_stats/merojob (HTTP 403): PERMISSION_DENIED")

    def raise_403_run(*a, **kw):
        raise RuntimeError("Firestore WRITE failed on newsroom_runs/latest (HTTP 403): PERMISSION_DENIED")

    monkeypatch.setattr(run_pipeline, "write_source_stats_to_firestore", raise_403_stats)
    monkeypatch.setattr(run_pipeline, "write_newsroom_run_to_firestore", raise_403_run)

    staged = run_pipeline.run_pipeline(mode="test", dry_run=False, offline=True)
    out = capsys.readouterr().out
    assert staged == []
    assert "WARNING: could not save source stats" in out
    assert "WARNING: could not save newsroom run status" in out
    assert "Drafts were saved. If the error is 403, publish firestore.rules in Firebase Console." in out
    assert "Firestore sync complete: 0 jobs, 0 tenders, 0 blogs upserted (0 source stats synced)" in out

    # Expiry: 403 warns and returns stats; non-403 still raises
    class FakeExpiryDb403:
        def list_documents(self, col: str):
            raise RuntimeError("Firestore READ failed on jobs (HTTP 403): PERMISSION_DENIED")

    monkeypatch.setattr(expiry, "get_firestore_client", lambda: FakeExpiryDb403())
    res = expiry.run_expiry(dry_run=False)
    exp_out = capsys.readouterr().out
    assert res["jobs_checked"] == 0
    assert "WARNING: expiry check could not update Firestore" in exp_out

    class FakeExpiryDb500:
        def list_documents(self, col: str):
            raise RuntimeError("Network timeout")

    monkeypatch.setattr(expiry, "get_firestore_client", lambda: FakeExpiryDb500())
    try:
        expiry.run_expiry(dry_run=False)
        assert False, "Expected non-403 error to raise"
    except RuntimeError as exc:
        assert "Network timeout" in str(exc)

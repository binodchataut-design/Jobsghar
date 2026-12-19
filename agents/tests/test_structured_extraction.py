"""Golden fixture regression suite for link harvesting, metadata extraction, anti-hallucination, and writer preservation."""

from __future__ import annotations

import sys
from pathlib import Path

AGENTS_DIR = Path(__file__).resolve().parent.parent
FIXTURES_DIR = Path(__file__).resolve().parent / "fixtures"
if str(AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(AGENTS_DIR))

from config import ScoutItem  # noqa: E402
from extraction_prompts import validate_extracted_links  # noqa: E402
from link_extractor import extract_links_from_html  # noqa: E402
from metadata_extractor import extract_notice_metadata  # noqa: E402
from newsroom_crawlee import is_valid_detail_url, process_notice_content  # noqa: E402
from writer_seo import JobAiExtraction, TenderAiExtraction, format_job_output, format_tender_output  # noqa: E402


def test_fixture_job_portal_links_and_metadata():
    html = (FIXTURES_DIR / "job_portal.html").read_text(encoding="utf-8")
    url = "https://portal.example.np/jobs/fin-officer-12"
    harvest = extract_links_from_html(html, url)
    meta = extract_notice_metadata(title="Finance & Admin Officer", raw_text=html, html=html)

    assert harvest.apply_url == "https://apply.hdfnepal.org/jobs/fin-officer-12"
    assert len(harvest.document_links) == 1
    assert harvest.document_links[0].url == "https://portal.example.np/uploads/syllabus-officer-2083.pdf"
    assert harvest.document_links[0].doc_type == "syllabus"
    assert meta.reference_number == "HDF-2083/84-12"
    assert meta.application_email == "careers@hdfnepal.org"
    assert meta.closing_time == "17:00 hrs"
    # Noise links (facebook sharer, bare homepage) must be filtered out
    all_urls = {c.url for c in harvest.candidates}
    assert not any("facebook.com" in u for u in all_urls)
    assert "https://portal.example.np/" not in all_urls


def test_fixture_eoi_rfp_onclick_data_href_and_metadata():
    html = (FIXTURES_DIR / "eoi_rfp_notice.html").read_text(encoding="utf-8")
    url = "https://ngoprocurement.example.org/notices/wash-09"
    harvest = extract_links_from_html(html, url)
    meta = extract_notice_metadata(
        title="Expression of Interest (EOI) & RFP for Rural Water Supply Study",
        raw_text=html,
        html=html,
    )

    assert harvest.apply_url == "https://procurement.washnepal.org/submit-eoi/9"
    doc_urls = {d.url: d.doc_type for d in harvest.document_links}
    assert doc_urls["https://ngoprocurement.example.org/docs/tor-wash-study.pdf"] == "tor"
    assert doc_urls["https://ngoprocurement.example.org/docs/corrigendum-1.pdf"] == "corrigendum"
    assert meta.reference_number == "NCB-WASH-2083/84-09"
    assert meta.notice_subtype == "eoi"
    assert meta.bid_security == "NPR 120,000"
    assert meta.doc_fee == "NPR 3,000"
    assert "2027-01-12" in meta.pre_bid_date


def test_fixture_egp_login_gated_records_portal_url_and_access_note():
    html = (FIXTURES_DIR / "egp_gated_notice.html").read_text(encoding="utf-8")
    url = "https://bolpatra.gov.np/egp/notices/55"
    harvest = extract_links_from_html(html, url)
    meta = extract_notice_metadata(title="Bid Notice", raw_text=html, html=html)

    assert harvest.access_note != ""
    assert any(c.url == url and c.kind == "source" for c in harvest.candidates)
    assert meta.reference_number == "EGP-KTM-2083/84-55"


def test_fixture_ocr_wrapped_url_and_preeti_snippet():
    ocr_text = (FIXTURES_DIR / "ocr_scanned_notice.txt").read_text(encoding="utf-8")
    item = process_notice_content(
        source={"id": "mohp", "name": "MoHP", "type": "tender", "trusted": True},
        url="https://mohp.example.gov.np/notices/19",
        title="g]kfn स्वास्थ्य सूचना",
        raw_text=ocr_text,
        extraction_mode="ocr",
        ocr_confidence=78.5,
        ocr_low_confidence=False,
    )
    assert item.preeti_converted is True
    assert "नेपाल" in item.title
    assert item.reference_number in ("2083/84-412", "RFQ-DOH-2083-19")
    assert item.notice_subtype == "rfq"
    assert any(
        d["url"] == "https://mohp.example.gov.np/uploads/rfq-medical-kit-2083.pdf"
        for d in item.document_links
    )


def test_fixture_blog_reference_links_preserved():
    html = (FIXTURES_DIR / "blog_article.html").read_text(encoding="utf-8")
    url = "https://jobsghar.com/source/blog-1"
    harvest = extract_links_from_html(html, url)

    ref_urls = [r.url for r in harvest.reference_links]
    assert "https://psc.gov.np/syllabus/kharidar-2083" in ref_urls
    assert not any("facebook.com" in u for u in ref_urls)


def test_adversarial_hallucinated_url_rejected():
    html = (FIXTURES_DIR / "job_portal.html").read_text(encoding="utf-8")
    url = "https://portal.example.np/jobs/fin-officer-12"
    harvest = extract_links_from_html(html, url)

    # Mock LLM hallucinating a fake apply URL and a fake PDF URL
    res = validate_extracted_links(
        proposed_apply_url="https://hallucinated-evil-site.com/apply-now",
        proposed_document_links=[
            {"label": "Fake PDF", "url": "https://invented-domain.org/fake.pdf", "doc_type": "tor"}
        ],
        harvest=harvest,
        original_source_url=url,
    )
    assert "https://hallucinated-evil-site.com/apply-now" in res["rejected_hallucinated_urls"]
    assert "https://invented-domain.org/fake.pdf" in res["rejected_hallucinated_urls"]
    # Real harvested apply_url & doc_links still preserved!
    assert res["apply_url"] == "https://apply.hdfnepal.org/jobs/fin-officer-12"
    assert any(
        d["url"] == "https://portal.example.np/uploads/syllabus-officer-2083.pdf"
        for d in res["document_links"]
    )


def test_writer_seo_preserves_locked_fields_verbatim():
    doc_links = [
        {"label": "Download ToR", "url": "https://ngoportal.org/tor.pdf", "doc_type": "tor"}
    ]
    job_item = ScoutItem(
        type="job",
        title="Program Officer",
        organization="Nepal Health NGO",
        source_url="https://ngoportal.org/jobs/77",
        source_name="NGO Portal",
        raw_text="Program Officer at Nepal Health NGO. Apply online. Vacancy Code: NHN-2083-77.",
        apply_url="https://apply.ngoportal.org/77",
        document_links=doc_links,
        reference_number="NHN-2083-77",
        application_email="hr@ngoportal.org",
    )
    job_out = format_job_output(
        JobAiExtraction(
            job_title="Program Officer",
            company_name="Nepal Health NGO",
            full_details="Paraphrased clean summary without URLs.",
        ),
        job_item,
        deadline_ad="2027-02-01",
    )
    assert job_out.original_source_url == "https://ngoportal.org/jobs/77"
    assert job_out.apply_url == "https://apply.ngoportal.org/77"
    assert job_out.reference_number == "NHN-2083-77"
    assert job_out.document_links == doc_links

    tender_item = ScoutItem(
        type="tender",
        title="Supply of Solar Pumps",
        organization="Rural Energy Office",
        source_url="https://bolpatra.gov.np/egp/bid/88",
        source_name="Bolpatra",
        raw_text="IFB No: REO-2083-88. Supply of Solar Pumps.",
        apply_url="https://bolpatra.gov.np/egp/apply/88",
        document_links=doc_links,
        reference_number="REO-2083-88",
        notice_subtype="ifb",
    )
    tender_out = format_tender_output(
        TenderAiExtraction(
            tender_title="Supply of Solar Pumps",
            procuring_entity="Rural Energy Office",
            full_details="Paraphrased tender overview.",
        ),
        tender_item,
        deadline_ad="2027-02-15",
    )
    assert tender_out.original_source_url == "https://bolpatra.gov.np/egp/bid/88"
    assert tender_out.apply_url == "https://bolpatra.gov.np/egp/apply/88"
    assert tender_out.reference_number == "REO-2083-88"
    assert tender_out.notice_subtype == "ifb"
    assert tender_out.document_links == doc_links


def test_detail_url_filter_rejects_trackers_search_jobseeker_and_homepages():
    src = {"id": "merojob", "url": "https://merojob.com/"}
    assert is_valid_detail_url("https://statcounter.com/", src, "https://merojob.com/") is False
    assert is_valid_detail_url("https://merojob.com/jobseeker", src, "https://merojob.com/") is False
    assert is_valid_detail_url("https://merojob.com/search?q=it", src, "https://merojob.com/") is False
    assert is_valid_detail_url("https://merojob.com/", src, "https://merojob.com/") is False
    assert is_valid_detail_url("https://merojob.com/account-executive-111/", src, "https://merojob.com/") is True


def test_reference_number_rejects_hex_css_script_and_generic_tokens():
    noisy_html = """
    <html>
      <head>
        <style>.btn { color: #2460b9; width: 100px; }</style>
        <script>var refNo = "2460b9"; var jobId = "sNepal"; var bid = "seeker";</script>
      </head>
      <body>
        <nav>Job ID: seeker | Notice: width | Ref: 2460b9</nav>
        <main>
          <h1>Software Engineer</h1>
          <p>Apply online for Software Engineer in Kathmandu.</p>
        </main>
      </body>
    </html>
    """
    meta = extract_notice_metadata(title="Software Engineer", raw_text=noisy_html, html=noisy_html)
    assert meta.reference_number == ""


def test_nav_and_job_cards_do_not_produce_document_links_or_flip_subtype():
    html = """
    <html>
      <body>
        <header>
          <nav>
            <a href="/tenders">Tender Notice, EOI, Bids</a>
            <a href="/success-stories">Success Stories</a>
          </nav>
        </header>
        <main>
          <h1>Senior Python Developer</h1>
          <p>Build backend APIs in Kathmandu.</p>
          <a href="https://jobs.example.np/apply/python-dev-1" class="btn">Apply Now</a>
          <aside class="related-jobs">
            <a href="/operations-manager-director-99">Operations Manager / Director</a>
          </aside>
        </main>
        <footer><a href="https://statcounter.com/">Statcounter</a></footer>
      </body>
    </html>
    """
    item = process_notice_content(
        source={"id": "jobsnepal", "name": "JobsNepal", "type": "job"},
        url="https://jobs.example.np/senior-python-developer-1",
        title="Senior Python Developer",
        raw_text="Senior Python Developer. Build backend APIs in Kathmandu.",
        extraction_mode="http",
        html=html,
    )
    assert item.document_links == []
    assert item.notice_subtype == ""
    assert item.apply_url == "https://jobs.example.np/apply/python-dev-1"


def test_eoi_rfp_notice_keeps_parent_subtype_with_corrigendum_pdf_link():
    html = (FIXTURES_DIR / "eoi_rfp_notice.html").read_text(encoding="utf-8")
    item = process_notice_content(
        source={"id": "ngo-proc", "name": "NGO Procurement", "type": "tender"},
        url="https://ngo.org.np/procurement/ifb-2083",
        title="Expression of Interest (EOI) & RFP for Rural Water Supply Study",
        raw_text="IFB No: NCB-WASH-2083/84-09. Corrigendum No. 1 attached.",
        extraction_mode="http",
        html=html,
    )
    assert item.notice_subtype == "eoi"


def test_blog_article_populates_reference_links_cleanly():
    html = (FIXTURES_DIR / "blog_article.html").read_text(encoding="utf-8")
    item = process_notice_content(
        source={"id": "blog", "name": "JobsGhar Career Guide", "type": "blog"},
        url="https://jobsghar.com/blog/lok-sewa-guide",
        title="How to Prepare for Lok Sewa Kharidar Exam 2083",
        raw_text="Always verify the latest syllabus on the official portal.",
        extraction_mode="http",
        html=html,
    )
    assert len(item.reference_links) == 1
    assert item.reference_links[0]["url"] == "https://psc.gov.np/syllabus/kharidar-2083"


def test_multi_position_145525_extracts_all_5_jd_links_and_full_body():
    html = (FIXTURES_DIR / "jobsnepal_various_145525.html").read_text(encoding="utf-8")
    src = {
        "id": "jobsnepal",
        "name": "JobsNepal",
        "type": "job",
        "url": "https://www.jobsnepal.com/",
        "detail_container_selector": ".job-description, .job-detail, .job-details, main, article",
    }
    url = "https://www.jobsnepal.com/various-positions-145525"
    item = process_notice_content(
        source=src,
        url=url,
        title="Various Positions",
        raw_text="",
        extraction_mode="http",
        html=html,
    )

    assert len(item.document_links) == 5
    labels = [d["label"] for d in item.document_links]
    assert all(lbl != "LINK" for lbl in labels)
    assert any("Admin and Finance Officer" in lbl for lbl in labels)
    assert any("Social Worker" in lbl for lbl in labels)
    assert any("Child Protection Officer" in lbl for lbl in labels)
    assert any("Psychosocial Counsellor" in lbl for lbl in labels)
    assert any("Community Outreach Worker" in lbl for lbl in labels)

    # Zero leakage from Similar Jobs / Jobs by Categories / Share
    all_urls = [d["url"] for d in item.document_links] + [r["url"] for r in item.reference_links]
    assert not any("driver-office-support-145544" in u for u in all_urls)
    assert not any("facebook.com" in u for u in all_urls)

    # Full body retains all 5 positions, application procedures, and email
    assert "Admin and Finance Officer" in item.summary_en
    assert "Community Outreach Worker" in item.summary_en
    assert "Application procedures" in item.summary_en
    assert "recruitment@ovnnepal.org" in item.summary_en
    assert item.application_email == "recruitment@ovnnepal.org"

    # writer_seo preserves all 5 JD links verbatim
    scout_item = ScoutItem(
        type="job",
        title="Various Positions",
        organization="Opportunity Village Nepal",
        source_url=url,
        source_name="JobsNepal",
        raw_text=item.summary_en,
        document_links=item.document_links,
        application_email=item.application_email,
    )
    out = format_job_output(
        JobAiExtraction(
            job_title="Various Positions",
            company_name="Opportunity Village Nepal",
            full_details=item.summary_en,
        ),
        scout_item,
        deadline_ad="2026-12-24",
    )
    assert len(out.document_links) == 5
    assert [d["url"] for d in out.document_links] == [d["url"] for d in item.document_links]


def test_multi_position_145539_145471_sharepoint_and_tinyurl_jd_links():
    html = (FIXTURES_DIR / "jobsnepal_various_145539_145471.html").read_text(encoding="utf-8")
    src = {
        "id": "jobsnepal",
        "name": "JobsNepal",
        "type": "job",
        "url": "https://www.jobsnepal.com/",
        "detail_container_selector": ".job-description, .job-detail, .job-details, main, article",
    }
    item = process_notice_content(
        source=src,
        url="https://www.jobsnepal.com/job-vacancy-for-various-positions-145539",
        title="Job Vacancy for Various Positions!",
        raw_text="",
        extraction_mode="http",
        html=html,
    )

    doc_urls = [d["url"] for d in item.document_links]
    assert len(doc_urls) == 5  # 3 SharePoint JDs + 1 tinyurl plain-text JD + 1 SharePoint Application Form
    assert any("tinyurl.com/jd-field-officer-2083" in u for u in doc_urls)
    assert any("sharepoint.com" in u and d["doc_type"] == "application_form" for d in item.document_links for u in [d["url"]])
    assert item.application_email == "vacancy@csrcnepal.org"
    assert not any("unrelated-job-999" in u for u in doc_urls + [r["url"] for r in item.reference_links])



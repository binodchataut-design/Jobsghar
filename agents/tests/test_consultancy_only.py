from config import classify_work_type
from scout import classify_type


def test_consultancy_notices_from_job_portals_become_notices():
    for title in (
        "Hiring of Individual Consultant for Impact Study",
        "Consultancy Service for Website Development",
        "Selection of a Consulting Firm",
    ):
        assert classify_type(title, "job") == "tender", title
        assert classify_work_type(title) == "consultancy", title


def test_consultant_job_titles_stay_jobs():
    for title in ("Education Consultant", "Sales Consultant"):
        assert classify_type(title, "job") == "job", title


def test_supply_and_construction_are_not_consultancy():
    for title in ("Sealed Quotation for Supply of Laptops", "Construction of Road"):
        assert classify_work_type(title) != "consultancy", title

from datetime import date

from dateparse import extract_deadline

TODAY = date(2026, 12, 10)


def dl(text):
    return extract_deadline(text, today=TODAY)


def test_posted_date_is_not_the_deadline():
    # Old scout picked the FIRST date (posted) -> job rejected as expired.
    text = "Posted: 2026-12-01\nApply Before: Dec 30, 2026\nAccountant at ABC Pvt. Ltd."
    r = dl(text)
    assert r.deadline_ad == "2026-12-30" and r.anchored


def test_posted_only_in_the_past_means_unknown_not_expired():
    r = dl("Date Posted: December 01, 2026. Great opportunity.")
    assert r.deadline_ad == ""


def test_day_month_year_with_ordinal():
    assert dl("Closing date: 25th December 2026").deadline_ad == "2026-12-25"


def test_dmy_numeric():
    assert dl("Deadline 25-12-2026").deadline_ad == "2026-12-25"


def test_devanagari_bs_date_is_converted():
    r = dl("दरखास्त दिने अन्तिम मिति: २०८३/०९/०५")
    assert r.deadline_bs == "2083-09-05"
    assert r.deadline_ad and r.deadline_ad.startswith("2026-12")


def test_bs_with_danda_separator():
    r = dl("अन्तिम मिति २०८३।०९।१५")
    assert r.deadline_bs == "2083-09-15"


def test_relative_days_left():
    assert dl("Only 5 days left to apply").deadline_ad == "2026-12-15"


def test_expires_today():
    assert dl("Expires today").deadline_ad == "2026-12-10"


def test_latest_labelled_date_wins():
    t = "Application deadline: 2026-12-20. Extended deadline: 2026-12-28"
    assert dl(t).deadline_ad == "2026-12-28"


def test_real_expired_notice_is_still_expired():
    r = dl("Last date: 2026-11-01")
    assert r.deadline_ad == "2026-11-01" and r.anchored  # verifier will reject as expired

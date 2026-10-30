"""Quels liens officiels vérifier maintenant (ADR-014 D7, ADR-016 D12)."""

from datetime import UTC, datetime, timedelta

from app.domain.link_check_schedule import urls_to_check

NOW = datetime(2026, 10, 30, 18, 0, tzinfo=UTC)
WEEK = timedelta(days=7)
AIRBUS = "https://www.airbus.com/en/investors"
BARCLAYS = "https://home.barclays"
LVMH = "https://www.lvmh.com"


def test_a_link_never_checked_is_checked_without_waiting_for_the_week() -> None:
    # Vérification complète la veille, puis le catalogue élargi ajoute le site de Barclays
    checked = {AIRBUS: NOW - timedelta(days=1)}

    assert urls_to_check([AIRBUS, BARCLAYS], checked, NOW, WEEK, limit=10) == [BARCLAYS]


def test_a_link_is_checked_again_once_its_own_check_is_a_week_old() -> None:
    checked = {AIRBUS: NOW - timedelta(days=7), BARCLAYS: NOW - timedelta(hours=1)}

    assert urls_to_check([AIRBUS, BARCLAYS], checked, NOW, WEEK, limit=10) == [AIRBUS]


def test_a_batch_takes_never_checked_links_first_then_the_oldest() -> None:
    checked = {AIRBUS: NOW - timedelta(days=8), LVMH: NOW - timedelta(days=9)}

    batch = urls_to_check([AIRBUS, LVMH, BARCLAYS], checked, NOW, WEEK, limit=2)

    assert batch == [BARCLAYS, LVMH]


def test_nothing_to_check_when_every_link_is_recent() -> None:
    checked = {BARCLAYS: NOW - timedelta(days=6)}

    assert urls_to_check([BARCLAYS], checked, NOW, WEEK, limit=10) == []

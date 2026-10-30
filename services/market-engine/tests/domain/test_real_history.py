"""Instruments assez couverts par un historique réel pour y rejouer des clients (ADR-017)."""

from datetime import date, timedelta

from app.domain.real_history import covered_symbols

SESSIONS = {date(2026, 9, 1) + timedelta(days=offset) for offset in range(20)}


def test_an_instrument_missing_a_tenth_of_its_sessions_is_still_covered() -> None:
    eighteen = set(sorted(SESSIONS)[:18])

    covered = covered_symbols({"KO": SESSIONS, "JPM": eighteen}, {"KO": SESSIONS, "JPM": SESSIONS})

    # 18 séances sur 20, soit 90 % : admis
    assert covered == {"KO", "JPM"}


def test_a_sparse_history_is_left_out_even_if_alone_on_its_market() -> None:
    # Seul instrument réel de sa place : il est jugé sur le calendrier, pas sur ses voisins
    sparse = set(sorted(SESSIONS)[:3])

    assert covered_symbols({"AIR": sparse}, {"AIR": SESSIONS}) == set()


def test_days_outside_the_market_sessions_do_not_count() -> None:
    weekend = {date(2026, 9, 5), date(2026, 9, 6)}
    sessions = set(sorted(SESSIONS)[:2])

    assert covered_symbols({"KO": weekend}, {"KO": sessions}) == set()
    assert covered_symbols({"KO": set()}, {"KO": set()}) == set()

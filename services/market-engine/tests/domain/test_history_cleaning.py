"""Corrections de l'historique des devises (F-MKT-14), sur les cas réels constatés à l'import."""

from datetime import UTC, date, datetime
from decimal import Decimal

from app.domain.candles import Candle
from app.domain.history_cleaning import (
    Correction,
    clean_currency_history,
    clip_aberrant_wicks,
    rebuild_missing_closes,
    remove_isolated_days,
)


def candle(day: str, open_price: str, high: str, low: str, close: str) -> Candle:
    return Candle(
        datetime.combine(date.fromisoformat(day), datetime.min.time(), tzinfo=UTC),
        Decimal(open_price),
        Decimal(high),
        Decimal(low),
        Decimal(close),
        0,
    )


# EUR/USD tel que publié : le 08/12/2008 est décalé de +16 %, entre deux journées proches.
EURUSD_DECEMBER_2008 = [
    candle("2008-12-05", "1.27769", "1.27920", "1.26381", "1.27170"),
    candle("2008-12-08", "1.48989", "1.49640", "1.48181", "1.49180"),
    candle("2008-12-09", "1.29141", "1.29960", "1.28090", "1.29261"),
]


def test_an_isolated_day_far_from_both_neighbours_is_removed() -> None:
    kept, corrections = remove_isolated_days(EURUSD_DECEMBER_2008)

    # 1,4918 / 1,2717 - 1 = +17,3 % et 1,4918 / 1,29261 - 1 = +15,4 % (> 10 %) ;
    # 1,29261 / 1,2717 - 1 = +1,6 % (< 3 %) : les voisins s'accordent.
    assert [c.open_time.date() for c in kept] == [date(2008, 12, 5), date(2008, 12, 9)]
    assert corrections == [Correction(date(2008, 12, 8), "journée isolée retirée")]


def test_a_real_crash_that_does_not_come_back_is_kept() -> None:
    # USD/CHF, 15-16/01/2015 : la BNS abandonne le cours plancher, le franc s'envole et y reste.
    history = [
        candle("2015-01-14", "1.01970", "1.02386", "1.01416", "1.01950"),
        candle("2015-01-15", "1.01900", "1.02195", "0.73271", "1.01893"),
        candle("2015-01-16", "0.85420", "0.87985", "0.85022", "0.85440"),
    ]

    cleaned, corrections = clean_currency_history(history)

    assert cleaned == history  # plus bas à 71,9 % du corps : au-dessus du seuil de 65 %
    assert corrections == []


def test_a_close_equal_to_the_open_on_a_moving_day_becomes_the_next_open() -> None:
    history = [
        candle("2023-12-28", "1.11086", "1.11397", "1.10477", "1.11086"),
        candle("2023-12-29", "1.10682", "1.10889", "1.10006", "1.10682"),
        candle("2024-01-01", "1.10558", "1.10600", "1.10340", "1.10600"),  # corps réel
    ]

    rebuilt, corrections = rebuild_missing_closes(history)

    assert rebuilt[0].close == Decimal("1.10682")  # ouverture du 29/12
    assert rebuilt[1].close == Decimal("1.10558")  # ouverture du 01/01
    assert rebuilt[2] == history[2]
    assert [c.day for c in corrections] == [date(2023, 12, 28), date(2023, 12, 29)]


def test_a_rebuilt_close_outside_the_range_widens_it() -> None:
    history = [
        candle("2024-03-04", "1.0850", "1.0870", "1.0840", "1.0850"),
        candle("2024-03-05", "1.0880", "1.0900", "1.0860", "1.0890"),
    ]

    rebuilt, _ = rebuild_missing_closes(history)

    assert rebuilt[0].close == Decimal("1.0880")
    assert rebuilt[0].high == Decimal("1.0880")  # 1,0880 > ancien plus haut 1,0870
    assert rebuilt[0].low == Decimal("1.0840")


def test_the_last_day_and_a_day_that_did_not_move_are_left_alone() -> None:
    history = [
        candle("2024-03-08", "1.0900", "1.0900", "1.0900", "1.0900"),  # aucun mouvement
        candle("2024-03-11", "1.0930", "1.0950", "1.0910", "1.0930"),  # dernier jour
    ]

    rebuilt, corrections = rebuild_missing_closes(history)

    assert rebuilt == history
    assert corrections == []


def test_an_impossible_wick_is_brought_back_to_the_body() -> None:
    # EUR/GBP, 17/03/2008 : plus bas publié à 0,0066 pour une bougie entre 0,78 et 0,7881.
    history = [candle("2008-03-17", "0.78000", "0.79080", "0.00660", "0.78810")]

    cleaned, corrections = clip_aberrant_wicks(history)

    assert cleaned[0].low == Decimal("0.78000")  # bas du corps : min(ouverture, clôture)
    assert cleaned[0].high == Decimal("0.79080")
    assert corrections == [Correction(date(2008, 3, 17), "mèche aberrante corrigée")]


def test_an_impossible_high_is_brought_back_too() -> None:
    history = [candle("2012-01-27", "1.30", "2.10", "1.29", "1.31")]  # 2,10 x 0,65 > 1,31

    cleaned, _ = clip_aberrant_wicks(history)

    assert cleaned[0].high == Decimal("1.31")


def test_all_rules_together_list_every_correction_by_date() -> None:
    history = [
        *EURUSD_DECEMBER_2008,
        candle("2012-01-27", "1.30892", "1.31600", "0.76057", "1.30928"),
    ]

    cleaned, corrections = clean_currency_history(history)

    assert len(cleaned) == 3
    assert [(c.day, c.rule) for c in corrections] == [
        (date(2008, 12, 8), "journée isolée retirée"),
        (date(2012, 1, 27), "mèche aberrante corrigée"),
    ]

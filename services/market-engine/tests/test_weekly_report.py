"""Le rapport hebdomadaire en PDF (EXT-12) : ses chiffres, ses étiquettes et son plan."""

from datetime import UTC, date, datetime
from io import BytesIO

import pytest
from pypdf import PdfReader

from app.schemas.weekly_report import (
    WeeklyAlertBody,
    WeeklyOrderBody,
    WeeklyOrdersBody,
    WeeklyPositionBody,
    WeeklyReportBody,
    WeeklyRiskBody,
    WeeklySummaryBody,
)
from app.services.weekly_report import data_labels, render_weekly_report


def report(**changes: object) -> WeeklyReportBody:
    base = WeeklyReportBody(
        portfolio_name="Mon portefeuille <test>",
        reference_currency="USD",
        first_day=date(2026, 10, 26),
        last_day=date(2026, 11, 1),
        generated_at=datetime(2026, 11, 2, 6, 0, tzinfo=UTC),
        market_mode="REAL_DELAYED",
        has_synthetic_history=False,
        is_demo_account=False,
        summary=WeeklySummaryBody(
            total_value="10970.19",
            cash="1234.50",
            is_valuation_complete=True,
            opening_value=10000.0,
            closing_value=10970.19,
            week_return=0.097019,
            benchmark_name="S&P 500",
            benchmark_return=-0.012,
            fees_paid="4.20",
        ),
        positions=[
            WeeklyPositionBody(
                symbol="KO",
                quantity="10",
                currency="USD",
                market_value="620.00",
                unrealized_pnl="20.00",
            ),
            WeeklyPositionBody(
                symbol="AIR",
                quantity="2.5",
                currency="EUR",
                market_value=None,
                unrealized_pnl=None,
            ),
        ],
        position_count=7,
        orders=WeeklyOrdersBody(
            executed_count=2,
            buy_count=1,
            sell_count=1,
            automatic_count=1,
            rows=[
                WeeklyOrderBody(
                    executed_at=datetime(2026, 10, 27, 14, 30, tzinfo=UTC),
                    symbol="KO",
                    is_buy=True,
                    quantity="10",
                    price="60",
                    currency="USD",
                    is_automatic=False,
                ),
                WeeklyOrderBody(
                    executed_at=datetime(2026, 10, 28, 15, 0, tzinfo=UTC),
                    symbol="MSFT",
                    is_buy=False,
                    quantity="1",
                    price="410.25",
                    currency="USD",
                    is_automatic=True,
                ),
            ],
        ),
        risk=WeeklyRiskBody(
            status="COMPLETE",
            historical_var=312.5,
            annualized_volatility=0.214,
            max_drawdown=0.18,
            has_synthetic_history=False,
            alerts=[
                WeeklyAlertBody(
                    opened_at=datetime(2026, 10, 29, 9, 0, tzinfo=UTC),
                    message="KO : 65,2 % du portefeuille, au-delà du seuil.",
                    is_still_open=True,
                )
            ],
        ),
    )
    return base.model_copy(update=changes)


def text_of(pdf: bytes) -> str:
    pages = PdfReader(BytesIO(pdf)).pages
    return " ".join(page.extract_text() for page in pages).replace("\n", " ").replace("\xa0", " ")


def test_the_figures_are_written_in_french_with_their_currency() -> None:
    text = text_of(render_weekly_report(report()))

    assert "10 970,19 USD" in text
    assert "1 234,50 USD" in text
    assert "4,20 USD" in text
    assert "+9,7 %" in text
    assert "-1,2 %" in text
    assert "S&P 500" in text
    assert "312,50 USD" in text
    assert "21,4 %" in text


def test_every_section_explains_itself_and_the_warning_is_there() -> None:
    text = text_of(render_weekly_report(report()))

    for title in ("Valeur du portefeuille", "Performance", "Positions", "Ordres", "Risque"):
        assert title in text
    assert "qu'une fois sur vingt" in text
    assert "Argent virtuel · aucun conseil en investissement." in text


def test_a_gain_on_a_position_has_its_sign_and_a_rate_keeps_its_decimals() -> None:
    orders = WeeklyOrdersBody(
        executed_count=1,
        buy_count=1,
        sell_count=0,
        automatic_count=0,
        rows=[
            WeeklyOrderBody(
                executed_at=datetime(2026, 10, 27, 14, 30, tzinfo=UTC),
                symbol="EURCHF",
                is_buy=True,
                quantity="1000",
                price="0.92354",
                currency="CHF",
                is_automatic=False,
            )
        ],
    )

    text = text_of(render_weekly_report(report(orders=orders)))

    assert "+20,00 USD" in text
    assert "0,92354 CHF" in text


def test_a_missing_value_stays_missing() -> None:
    text = text_of(render_weekly_report(report()))

    assert "AIR" in text
    assert "0,00 EUR" not in text
    assert "—" in text


def test_it_says_when_more_positions_exist_than_it_lists() -> None:
    assert "Et 5 autres positions." in text_of(render_weekly_report(report()))


def test_an_automatic_sale_is_counted() -> None:
    assert "2 exécutions : 1 achat, 1 vente, 1 ordre automatique." in text_of(
        render_weekly_report(report())
    )


def test_an_alert_says_whether_it_is_still_open() -> None:
    text = text_of(render_weekly_report(report()))

    assert "29/10/2026" in text
    assert "Toujours ouverte." in text


def test_a_quiet_week_says_so() -> None:
    quiet = report(
        positions=[],
        position_count=0,
        orders=WeeklyOrdersBody(
            executed_count=0, buy_count=0, sell_count=0, automatic_count=0, rows=[]
        ),
        risk=WeeklyRiskBody(
            status="NO_POSITION",
            historical_var=None,
            annualized_volatility=None,
            max_drawdown=None,
            has_synthetic_history=False,
            alerts=[],
        ),
    )

    text = text_of(render_weekly_report(quiet))

    assert "Aucune position ouverte." in text
    assert "Aucun ordre exécuté cette semaine." in text
    assert "Aucune alerte cette semaine." in text


@pytest.mark.parametrize(
    ("mode", "label"),
    [
        ("SIMULATED", "Simulé"),
        ("HISTORICAL_REPLAY", "Rejeu historique"),
        ("REAL_DELAYED", "Réel différé"),
    ],
)
def test_the_mode_is_always_stated(mode: str, label: str) -> None:
    assert label in data_labels(report(market_mode=mode))


def test_synthetic_and_demo_data_are_labelled() -> None:
    labels = data_labels(report(has_synthetic_history=True, is_demo_account=True))

    assert "synthétique" in labels
    assert "Compte de démonstration." in labels


def test_the_pdf_is_real_text_with_an_outline_and_a_language() -> None:
    reader = PdfReader(BytesIO(render_weekly_report(report())))

    assert reader.metadata is not None
    assert reader.metadata.title == "Rapport hebdomadaire : Mon portefeuille <test>"
    assert [entry.title for entry in reader.outline] == [  # type: ignore[union-attr]
        "Valeur du portefeuille",
        "Performance de la semaine",
        "Positions",
        "Ordres de la semaine",
        "Risque",
        "Alertes",
    ]
    assert str(reader.root_object["/Lang"]) == "fr-FR"

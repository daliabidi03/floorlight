"""Lecture des comptes annuels, sur des extraits des rapports récupérés le 28/10/2026."""

import json
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any

import pytest

from app.domain.fundamentals import CompanyFigure, DividendBasis, FundamentalMetric
from app.services.fundamentals_sources import (
    COMPANY_FILINGS,
    ESEF_SOURCE,
    SEC_SOURCE,
    CompanyFiling,
    _esef_period_end,
    esef_report_location,
    parse_esef_report,
    parse_sec_company_facts,
)

FIXTURES = Path(__file__).parent / "fixtures" / "fundamentals"
FILINGS = {filing.symbol: filing for filing in COMPANY_FILINGS}
Metric = FundamentalMetric


def read(name: str) -> dict[str, Any]:
    document: dict[str, Any] = json.loads((FIXTURES / name).read_text())
    return document


def figures_of(symbol: str) -> list[CompanyFigure]:
    filing = FILINGS[symbol]
    document = read(filing.download_file)
    if filing.source == SEC_SOURCE:
        return parse_sec_company_facts(document, filing)
    _, report_url = esef_report_location(read(filing.listing_file))
    return parse_esef_report(document, filing, report_url)


def figure(symbol: str, metric: FundamentalMetric, year: int = 2025) -> CompanyFigure:
    [found] = [f for f in figures_of(symbol) if f.metric is metric and f.fiscal_year == year]
    return found


class TestSecReports:
    def test_coca_cola_2025_accounts_come_from_its_10k(self) -> None:
        revenue = figure("KO", Metric.REVENUE)

        assert revenue.value == Decimal(47941000000)
        assert revenue.currency == "USD"
        assert revenue.period_end == date(2025, 12, 31)
        assert revenue.concepts == "us-gaap:Revenues"
        assert revenue.filing_url == (
            "https://www.sec.gov/Archives/edgar/data/21344/000162828026010047/"
        )
        assert figure("KO", Metric.DILUTED_EPS).value == Decimal("3.04")

    def test_the_debt_adds_up_its_three_parts(self) -> None:
        # 1 551 + 1 822 + 42 119 millions d'USD fin 2025
        debt = figure("KO", Metric.FINANCIAL_DEBT)

        assert debt.value == Decimal(45492000000)
        assert debt.concepts.count(" + ") == 2

    def test_the_previous_year_comes_from_the_comparatives_of_the_same_report(self) -> None:
        assert figure("KO", Metric.REVENUE, 2024).value == Decimal(47061000000)
        assert {f.fiscal_year for f in figures_of("KO")} == {2024, 2025}

    def test_quarterly_figures_are_left_aside(self) -> None:
        # L'extrait contient aussi les rapports trimestriels (10-Q) de 2025
        document = read(FILINGS["KO"].download_file)
        forms = {
            fact["form"]
            for units in document["facts"]["us-gaap"]["Revenues"]["units"].values()
            for fact in units
        }

        assert "10-Q" in forms
        assert len([f for f in figures_of("KO") if f.metric is Metric.REVENUE]) == 2

    def test_a_bank_has_total_assets_and_no_net_debt(self) -> None:
        metrics = {f.metric for f in figures_of("JPM")}

        assert Metric.TOTAL_ASSETS in metrics
        assert Metric.FINANCIAL_DEBT not in metrics
        assert figure("JPM", Metric.TOTAL_ASSETS).value == Decimal(4424900000000)

    def test_each_company_says_what_its_dividend_per_share_is(self) -> None:
        assert figure("KO", Metric.DIVIDEND_PER_SHARE).dividend_basis is DividendBasis.PAID
        assert figure("JPM", Metric.DIVIDEND_PER_SHARE).dividend_basis is DividendBasis.DECLARED
        assert figure("KO", Metric.REVENUE).dividend_basis is None


class TestEsefReports:
    def test_totalenergies_publishes_in_dollars_but_proposes_its_dividend_in_euros(self) -> None:
        assert figure("TTE", Metric.DILUTED_EPS).value == Decimal("5.78")
        assert figure("TTE", Metric.DILUTED_EPS).currency == "USD"
        dividend = figure("TTE", Metric.DIVIDEND_PER_SHARE)
        assert (dividend.value, dividend.currency) == (Decimal("3.4"), "EUR")
        assert dividend.dividend_basis is DividendBasis.PROPOSED

    def test_airbus_debt_uses_its_own_concepts(self) -> None:
        # 9 063 + 5 186 millions d'EUR fin 2025
        debt = figure("AIR", Metric.FINANCIAL_DEBT)

        assert debt.value == Decimal(14249000000)
        assert debt.concepts.startswith("airbus:")

    def test_the_cited_report_is_the_readable_version_of_the_latest_filing(self) -> None:
        revenue = figure("SAN", Metric.REVENUE)

        assert revenue.source == ESEF_SOURCE
        assert revenue.value == Decimal(43626000000)
        assert revenue.filing_url.startswith("https://filings.xbrl.org/549300E9PC51EN656011/2025")
        assert revenue.filing_url.endswith(".xhtml")

    def test_facts_broken_down_along_an_axis_are_left_aside(self) -> None:
        # Sanofi publie aussi la trésorerie de son activité Opella (axe des regroupements
        # d'entreprises) : seule celle du groupe, sans axe, est lue
        document = read(FILINGS["SAN"].download_file)
        with_axis = [
            fact["dimensions"]
            for fact in document["facts"].values()
            if any(":" in key for key in fact["dimensions"])
        ]

        assert with_axis[0]["concept"] == "ifrs-full:CashAndCashEquivalents"
        assert figure("SAN", Metric.CASH).value == Decimal(7657000000)


class TestEsefPeriods:
    @pytest.mark.parametrize(
        ("period", "end"),
        [
            ("2025-01-01T00:00:00/2026-01-01T00:00:00", date(2025, 12, 31)),
            ("2026-01-01T00:00:00", date(2025, 12, 31)),
        ],
    )
    def test_midnight_closes_the_previous_day(self, period: str, end: date) -> None:
        assert _esef_period_end(period) == end

    def test_a_half_year_is_not_a_fiscal_year(self) -> None:
        assert _esef_period_end("2025-01-01T00:00:00/2025-07-01T00:00:00") is None


def test_the_latest_period_of_the_listing_is_read() -> None:
    listing = {
        "data": [
            {"attributes": {"period_end": p, "json_url": f"/{p}.json", "report_url": f"/{p}.xhtml"}}
            for p in ("2025-12-31", "2023-12-31", "2024-12-31")
        ]
    }

    assert esef_report_location(listing) == (
        "https://filings.xbrl.org/2025-12-31.json",
        "https://filings.xbrl.org/2025-12-31.xhtml",
    )


@pytest.mark.parametrize("filing", COMPANY_FILINGS, ids=lambda filing: filing.symbol)
def test_every_mapped_indicator_is_found_for_2025(filing: CompanyFiling) -> None:
    found = {f.metric for f in figures_of(filing.symbol) if f.fiscal_year == 2025}

    assert found == set(filing.concepts)

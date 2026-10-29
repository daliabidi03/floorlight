"""Indicateurs officiels relevés chaque heure (étape 3, ADR-014 D5) : lecture des pages et des
fichiers des sources, sur des extraits fidèles récupérés le 29/10/2026, puis collecte."""

from collections.abc import Callable
from datetime import UTC, date, datetime
from decimal import Decimal
from pathlib import Path

import httpx2
import pytest

from app.domain.macro import Frequency, MacroIndicatorKind, MacroObservation, Zone
from app.services.data_source_repository import DataSourceRepository
from app.services.macro_repository import MacroRepository
from app.services.official_indicator_collector import OfficialIndicatorCollector
from app.services.official_macro_sources import (
    BCT_INDICATORS_SOURCE,
    EIA_SOURCE,
    INS_SOURCE,
    NY_FED_SOURCE,
    WORLD_BANK_SOURCE,
    parse_bct_policy_rate,
    parse_eia_crude_stocks,
    parse_ins_inflation,
    parse_ny_fed_policy_rate,
    parse_world_bank_indicator,
)
from app.services.official_report_repository import OfficialReport, OfficialReportRepository

FIXTURES = Path(__file__).parent / "fixtures" / "official"
NOW = datetime(2026, 10, 29, 15, tzinfo=UTC)


def text_of(name: str, encoding: str = "utf-8") -> str:
    return (FIXTURES / name).read_bytes().decode(encoding)


class TestSources:
    def test_the_fed_rate_is_the_middle_of_the_target_range_for_the_current_month(
        self,
    ) -> None:
        rate = parse_ny_fed_policy_rate(text_of("ny-fed-effr.json"))

        # Fourchette cible du 27/10/2026 : 3,75 à 4,00 % → (3,75 + 4,00) / 2 = 3,875 %
        assert rate == MacroObservation(
            Zone.US,
            MacroIndicatorKind.POLICY_RATE,
            Frequency.MONTHLY,
            "2026-10",
            0.03875,
            NY_FED_SOURCE,
            observed_on=date(2026, 10, 27),
        )

    def test_the_tunisian_policy_rate_is_read_whatever_the_page_encoding(self) -> None:
        # La page mêle UTF-8 et ISO-8859-1 : « intÃ©rÃªt » ; seuls les chiffres comptent
        rate = parse_bct_policy_rate(text_of("bct-home.html", "iso-8859-1"))

        assert (rate.zone, rate.period, rate.value) == (Zone.TUNISIA, "2026-10", 0.07)
        assert rate.observed_on == date(2026, 10, 28)
        assert rate.source == BCT_INDICATORS_SOURCE

    def test_tunisian_inflation_is_the_all_items_row_with_its_update_date(self) -> None:
        inflation = parse_ins_inflation(text_of("ins-inflation.html"))

        assert [o.period for o in inflation] == [f"2026-{month:02d}" for month in range(1, 10)]
        # « Ensemble », glissement annuel : 4,8 % en janvier, 5,6 % en septembre 2026
        assert (inflation[0].value, inflation[-1].value) == (0.048, 0.056)
        assert {o.source_updated_on for o in inflation} == {date(2026, 10, 5)}
        assert {o.source for o in inflation} == {INS_SOURCE}

    def test_world_bank_years_are_kept_for_tunisia_only_and_without_gaps(self) -> None:
        text = text_of("world-bank-tunisia-unemployment.json")

        unemployment = parse_world_bank_indicator(text, MacroIndicatorKind.UNEMPLOYMENT)

        assert [(o.period, o.value) for o in unemployment] == [
            ("2025", 0.15108),
            ("2024", 0.15341),
            ("2023", 0.15106),
        ]
        assert {o.frequency for o in unemployment} == {Frequency.ANNUAL}
        assert {o.source_updated_on for o in unemployment} == {date(2026, 10, 8)}
        empty = '[{"lastupdated": "2026-10-08"}, [{"countryiso3code": "TUN", "date": "2026"}]]'
        assert parse_world_bank_indicator(empty, MacroIndicatorKind.GDP_GROWTH) == []

    def test_us_crude_stocks_are_the_commercial_line_of_table_one(self) -> None:
        stocks = parse_eia_crude_stocks(text_of("eia-wpsr-table1.csv", "cp1252"))

        assert (stocks.week_end, stocks.value) == (date(2026, 10, 23), 410.625)
        assert (stocks.previous_week_end, stocks.previous_value) == (date(2026, 10, 16), 412.517)

    @pytest.mark.parametrize(
        "read",
        [
            lambda: parse_bct_policy_rate("<html>maintenance</html>"),
            lambda: parse_ins_inflation("<html>maintenance</html>"),
            lambda: parse_ny_fed_policy_rate('{"refRates": []}'),
            lambda: parse_eia_crude_stocks('"STUB_1","10/23/26","10/16/26"\n"Crude Oil","1","2"\n'),
            lambda: parse_world_bank_indicator(
                '[{"message": "invalid"}]', MacroIndicatorKind.GDP_GROWTH
            ),
        ],
    )
    def test_an_unexpected_page_gives_no_figure_rather_than_a_wrong_one(
        self, read: Callable[[], object]
    ) -> None:
        with pytest.raises(ValueError):
            read()


class MemoryMacro(MacroRepository):
    def __init__(self) -> None:
        self.saved: list[MacroObservation] = []

    def upsert(self, observations: list[MacroObservation]) -> None:
        self.saved += observations


class MemoryReports(OfficialReportRepository):
    def __init__(self) -> None:
        self.saved: list[OfficialReport] = []

    def save(self, report: OfficialReport) -> None:
        self.saved.append(report)


class MemorySources(DataSourceRepository):
    def __init__(self) -> None:
        self.retrieved: dict[str, datetime] = {}

    def mark_retrieved(self, code: str, retrieved_at: datetime) -> None:
        self.retrieved[code] = retrieved_at


def serve(failing_host: str | None = None) -> tuple[httpx2.Client, list[httpx2.Request]]:
    received: list[httpx2.Request] = []
    files = {
        "markets.newyorkfed.org": "ny-fed-effr.json",
        "www.bct.gov.tn": "bct-home.html",
        "www.ins.tn": "ins-inflation.html",
        "ir.eia.gov": "eia-wpsr-table1.csv",
    }

    def answer(request: httpx2.Request) -> httpx2.Response:
        received.append(request)
        host = request.url.host
        if host == failing_host:
            return httpx2.Response(503)
        if host == "api.worldbank.org":
            indicator = request.url.path.rsplit("/", 1)[-1]
            name = (
                "world-bank-tunisia-gdp-growth.json"
                if indicator == "NY.GDP.MKTP.KD.ZG"
                else "world-bank-tunisia-unemployment.json"
            )
            return httpx2.Response(200, content=(FIXTURES / name).read_bytes())
        return httpx2.Response(200, content=(FIXTURES / files[host]).read_bytes())

    return httpx2.Client(transport=httpx2.MockTransport(answer)), received


def collector(
    failing_host: str | None = None,
) -> tuple[
    OfficialIndicatorCollector, MemoryMacro, MemoryReports, MemorySources, list[httpx2.Request]
]:
    client, received = serve(failing_host)
    macro, reports, sources = MemoryMacro(), MemoryReports(), MemorySources()
    return (
        OfficialIndicatorCollector(client, macro, reports, sources, lambda: NOW),
        macro,
        reports,
        sources,
        received,
    )


class TestCollection:
    def test_each_source_is_read_once_and_dated(self) -> None:
        the_collector, macro, reports, sources, received = collector()

        report = the_collector.collect()

        assert report.failures == {}
        # Fed 1, BCT 1, INS 9 mois, Banque mondiale 3 + 3 années, EIA 1 semaine
        assert report.saved == {
            NY_FED_SOURCE: 1,
            BCT_INDICATORS_SOURCE: 1,
            INS_SOURCE: 9,
            WORLD_BANK_SOURCE: 6,
            EIA_SOURCE: 1,
        }
        # Une question par source, deux pour les deux indicateurs de la Banque mondiale
        assert len(received) == 6
        assert set(sources.retrieved) == set(report.saved)
        assert all(at == NOW for at in sources.retrieved.values())
        [stocks] = reports.saved
        assert (stocks.value, stocks.previous_value) == (Decimal("410.625"), Decimal("412.517"))
        assert stocks.retrieved_at == NOW
        assert {o.zone for o in macro.saved} == {Zone.US, Zone.TUNISIA}

    def test_a_source_that_does_not_answer_leaves_the_others(self) -> None:
        the_collector, macro, _, sources, _ = collector(failing_host="www.bct.gov.tn")

        report = the_collector.collect()

        assert report.failures == {BCT_INDICATORS_SOURCE: "HTTPStatusError"}
        assert BCT_INDICATORS_SOURCE not in sources.retrieved
        assert INS_SOURCE in report.saved
        assert all(o.source != BCT_INDICATORS_SOURCE for o in macro.saved)

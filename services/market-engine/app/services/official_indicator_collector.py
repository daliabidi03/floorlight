"""Collecte horaire des indicateurs officiels (étape 3, ADR-014 D5).

Une question par source et par relevé :
- Fed de New York : les 5 derniers jours publiés du taux effectif des fonds fédéraux ;
- Banque centrale de Tunisie : la page d'accueil de son site (taux directeur du jour) ;
- INS : la page de l'inflation ;
- Banque mondiale : une question par indicateur (croissance du PIB, chômage), 5 dernières années ;
- EIA : la table 1 du Weekly Petroleum Status Report.

Une source qui ne répond pas, ou dont la page a changé, n'empêche pas les autres ; ses chiffres
déjà connus restent en place. Chaque source relue a sa date de récupération mise à jour.
"""

import logging
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal

import httpx2

from app.domain.macro import MacroObservation
from app.services.data_source_repository import DataSourceRepository
from app.services.macro_repository import MacroRepository
from app.services.official_macro_sources import (
    BCT_HOME_URL,
    BCT_INDICATORS_SOURCE,
    EIA_SOURCE,
    EIA_WPSR_TABLE1_URL,
    INS_INFLATION_URL,
    INS_SOURCE,
    NY_FED_EFFR_URL,
    NY_FED_SOURCE,
    WORLD_BANK_INDICATORS,
    WORLD_BANK_SOURCE,
    WORLD_BANK_TUNISIA,
    WORLD_BANK_URL,
    parse_bct_policy_rate,
    parse_eia_crude_stocks,
    parse_ins_inflation,
    parse_ny_fed_policy_rate,
    parse_world_bank_indicator,
)
from app.services.official_report_repository import OfficialReport, OfficialReportRepository

_logger = logging.getLogger(__name__)

NY_FED_RECENT_DAYS = 5
WORLD_BANK_RECENT_YEARS = 5
# Encodage des pages : la BCT sert de l'ISO-8859-1, la table de l'EIA du Windows-1252
BCT_ENCODING = "iso-8859-1"
EIA_ENCODING = "cp1252"
US_CRUDE_STOCKS = "US_COMMERCIAL_CRUDE_STOCKS"
MILLION_BARRELS = "MILLION_BARRELS"


@dataclass(slots=True)
class IndicatorCollectionReport:
    """Ce que la collecte a fait : chiffres enregistrés par source, sources en échec."""

    saved: dict[str, int] = field(default_factory=dict)
    failures: dict[str, str] = field(default_factory=dict)


class OfficialIndicatorCollector:
    def __init__(
        self,
        client: httpx2.Client,
        macro: MacroRepository,
        reports: OfficialReportRepository,
        sources: DataSourceRepository,
        now: Callable[[], datetime],
    ) -> None:
        self.client = client
        self.macro = macro
        self.reports = reports
        self.sources = sources
        self.now = now

    def collect(self) -> IndicatorCollectionReport:
        report = IndicatorCollectionReport()
        readers: Mapping[str, Callable[[], int]] = {
            NY_FED_SOURCE: self._ny_fed,
            BCT_INDICATORS_SOURCE: self._bct,
            INS_SOURCE: self._ins,
            WORLD_BANK_SOURCE: self._world_bank,
            EIA_SOURCE: self._eia,
        }
        for source, read in readers.items():
            try:
                saved = read()
            except (httpx2.HTTPError, ValueError, KeyError) as error:
                report.failures[source] = type(error).__name__
                _logger.warning(
                    "indicateur officiel non lu", extra={"source": source, "error": str(error)}
                )
                continue
            report.saved[source] = saved
            self.sources.mark_retrieved(source, self.now())
        _logger.info(
            "indicateurs officiels relevés",
            extra={"saved": report.saved, "failures": report.failures},
        )
        return report

    def _get(self, url: str, params: Mapping[str, str | int] | None = None) -> httpx2.Response:
        response = self.client.get(url, params=dict(params or {}))
        response.raise_for_status()
        return response

    def _save(self, observations: list[MacroObservation]) -> int:
        self.macro.upsert(observations)
        return len(observations)

    def _ny_fed(self) -> int:
        text = self._get(NY_FED_EFFR_URL.format(count=NY_FED_RECENT_DAYS)).text
        return self._save([parse_ny_fed_policy_rate(text)])

    def _bct(self) -> int:
        html = self._get(BCT_HOME_URL).content.decode(BCT_ENCODING)
        return self._save([parse_bct_policy_rate(html)])

    def _ins(self) -> int:
        return self._save(parse_ins_inflation(self._get(INS_INFLATION_URL).text))

    def _world_bank(self) -> int:
        observations: list[MacroObservation] = []
        for kind, indicator in WORLD_BANK_INDICATORS.items():
            response = self._get(
                WORLD_BANK_URL.format(country=WORLD_BANK_TUNISIA, indicator=indicator),
                {"format": "json", "mrv": WORLD_BANK_RECENT_YEARS},
            )
            observations += parse_world_bank_indicator(response.text, kind)
        return self._save(observations)

    def _eia(self) -> int:
        stocks = parse_eia_crude_stocks(self._get(EIA_WPSR_TABLE1_URL).content.decode(EIA_ENCODING))
        self.reports.save(
            OfficialReport(
                report=US_CRUDE_STOCKS,
                period_end=stocks.week_end,
                value=Decimal(str(stocks.value)),
                unit=MILLION_BARRELS,
                previous_period_end=stocks.previous_week_end,
                previous_value=Decimal(str(stocks.previous_value)),
                source=EIA_SOURCE,
                retrieved_at=self.now(),
            )
        )
        return 1

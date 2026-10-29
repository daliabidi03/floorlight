"""Collecte des courbes de taux officielles du jour (feuille de route, étape 3).

Toutes les heures, le processus `official-data` demande les dernières publications :

- Trésor américain : taux au pair du jour, publiés chaque jour ouvré vers 18:00 à New York ;
- BCE : taux zéro de la courbe AAA de la zone euro, publiés vers midi le jour ouvré suivant ;
- Bundesbank : taux zéro des titres fédéraux (Svensson), publiés le jour même ou le lendemain.

Chaque courbe est ajustée comme l'historique (Nelson-Siegel, avec l'échelle τ de la source déjà
enregistrée) puis enregistrée avec l'heure de sa récupération. Une source qui ne répond pas
n'empêche pas les autres ; les courbes déjà connues restent en place.
"""

import logging
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from datetime import date, datetime

import httpx2

from app.domain.official_curve import OfficialCurve
from app.domain.price_models import fit_common_decay_time, fit_nelson_siegel
from app.services.history_download import (
    BUNDESBANK_CSV,
    BUNDESBANK_TENORS,
    BUNDESBANK_ZERO_YIELDS_URL,
    ECB_SPOT_RATES_URL,
    ECB_TENORS,
    TREASURY_PAR_YIELDS_URL,
)
from app.services.history_sources import (
    parse_bundesbank_yields,
    parse_ecb_spot_rates,
    parse_treasury_par_yields,
)
from app.services.official_curve_repository import OfficialCurveRepository

_logger = logging.getLogger(__name__)

# Les dernières publications de la BCE et de la Bundesbank : une semaine ouvrée et demie
RECENT_OBSERVATIONS = 8
# Un ajustement à 3 facteurs demande au moins 4 maturités observées ce jour-là.
MIN_CURVE_POINTS = 4

Observed = dict[date, list[tuple[float, float]]]


@dataclass(slots=True)
class CollectionReport:
    """Ce que la collecte a fait : jours enregistrés par source, sources en échec."""

    saved: dict[str, list[date]] = field(default_factory=dict)
    failures: dict[str, str] = field(default_factory=dict)


class OfficialCurveCollector:
    def __init__(
        self,
        client: httpx2.Client,
        curves: OfficialCurveRepository,
        now: Callable[[], datetime],
    ) -> None:
        self.client = client
        self.curves = curves
        self.now = now

    def collect(self) -> CollectionReport:
        report = CollectionReport()
        readers: Mapping[str, Callable[[], Observed]] = {
            "US_TREASURY": self._treasury,
            "ECB_YIELD_CURVE": self._ecb,
            "BUNDESBANK_YIELD_CURVE": self._bundesbank,
        }
        for curve, read in readers.items():
            try:
                observed = read()
            except (httpx2.HTTPError, ValueError, KeyError) as error:
                report.failures[curve] = type(error).__name__
                _logger.warning(
                    "courbe officielle non lue", extra={"curve": curve, "error": str(error)}
                )
                continue
            report.saved[curve] = self._save(curve, observed)
        _logger.info(
            "courbes officielles relevées",
            extra={
                "saved": {curve: len(days) for curve, days in report.saved.items()},
                "failures": report.failures,
            },
        )
        return report

    # --- Sources ------------------------------------------------------------------------------

    def _treasury(self) -> Observed:
        """L'année en cours ; en tout début d'année, la précédente si rien n'est encore publié."""
        today = self.now().date()
        observed = self._treasury_year(today.year)
        return observed or self._treasury_year(today.year - 1)

    def _treasury_year(self, year: int) -> Observed:
        response = self.client.get(
            TREASURY_PAR_YIELDS_URL.format(year=year),
            params={
                "type": "daily_treasury_yield_curve",
                "field_tdr_date_value": year,
                "_format": "csv",
            },
        )
        response.raise_for_status()
        return parse_treasury_par_yields(response.text)

    def _ecb(self) -> Observed:
        response = self.client.get(
            ECB_SPOT_RATES_URL.format(keys="+".join(f"SR_{tenor}" for tenor in ECB_TENORS)),
            params={
                "format": "csvdata",
                "detail": "dataonly",
                "lastNObservations": RECENT_OBSERVATIONS,
            },
        )
        response.raise_for_status()
        return parse_ecb_spot_rates(response.text)

    def _bundesbank(self) -> Observed:
        response = self.client.get(
            BUNDESBANK_ZERO_YIELDS_URL.format(tenors="+".join(BUNDESBANK_TENORS)),
            params={"lastNObservations": RECENT_OBSERVATIONS},
            headers=BUNDESBANK_CSV,
        )
        response.raise_for_status()
        return parse_bundesbank_yields(response.content.decode("utf-8-sig"))

    # --- Ajustement et enregistrement -------------------------------------------------------

    def _save(self, curve: str, observed: Observed) -> list[date]:
        today = self.now().date()
        days = {
            day: points
            for day, points in observed.items()
            if len(points) >= MIN_CURVE_POINTS and day <= today
        }
        if not days:
            return []
        known = self.curves.latest(curve, 1)
        # L'échelle τ de l'historique : des facteurs comparables d'un jour à l'autre (F-MKT-04)
        decay_time = (
            known[0].decay_time
            if known
            else fit_common_decay_time(
                [([m for m, _ in points], [r for _, r in points]) for points in days.values()]
            )
        )
        retrieved_at = self.now()
        fitted = []
        for day, points in sorted(days.items()):
            level, slope, curvature, _ = fit_nelson_siegel(
                [maturity for maturity, _ in points], [rate for _, rate in points], [decay_time]
            )
            fitted.append(
                OfficialCurve(curve, day, level, slope, curvature, decay_time, retrieved_at)
            )
        self.curves.save(fitted)
        return [curve.day for curve in fitted]

"""Relevé et lecture de l'inflation des pays du monde (ADR-022 D7), source officielle : la Banque
mondiale (CC BY 4.0, citée). Relevé une fois par jour par `official-data` ; la Banque mondiale
publie une valeur par an et par pays."""

import gettext
import logging
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime

import httpx2
import pycountry
from sqlalchemy import Engine, text

from app.domain.world_inflation import CountryInflation, countries_of, inflation_of

_logger = logging.getLogger(__name__)

WORLD_BANK_SOURCE = "WORLD_BANK_WDI"
INFLATION_INDICATOR = "INFLATION"
# Traduction française des noms de pays de la norme ISO 3166-1, livrée avec pycountry
FRENCH = gettext.translation("iso3166-1", pycountry.LOCALES_DIR, languages=["fr"])
COUNTRIES_URL = "https://api.worldbank.org/v2/country?format=json&per_page=400"
INFLATION_URL = (
    "https://api.worldbank.org/v2/country/all/indicator/FP.CPI.TOTL.ZG"
    "?format=json&per_page=400&mrnev=1"
)


@dataclass(frozen=True, slots=True)
class StoredCountryInflation:
    inflation: CountryInflation
    # Code ISO 3166-1 numérique (« 788 » pour la Tunisie), celui des contours de la carte
    numeric_code: str | None
    # Nom français de la norme ISO 3166 ; celui de la Banque mondiale (anglais) à défaut
    french_name: str
    retrieved_at: datetime


class CountryIndicatorRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def replace_inflation(self, rows: list[CountryInflation], retrieved_at: datetime) -> None:
        with self.engine.begin() as connection:
            connection.execute(
                text("DELETE FROM country_indicators WHERE indicator = :indicator"),
                {"indicator": INFLATION_INDICATOR},
            )
            if rows:
                connection.execute(
                    text(
                        """
                        INSERT INTO country_indicators (
                            country_code, indicator, year, value, country_name, source,
                            retrieved_at)
                        VALUES (:code, :indicator, :year, :value, :name, :source, :retrieved_at)
                        """
                    ),
                    [
                        {
                            "code": row.country_code,
                            "indicator": INFLATION_INDICATOR,
                            "year": row.year,
                            "value": row.percent,
                            "name": row.country_name,
                            "source": WORLD_BANK_SOURCE,
                            "retrieved_at": retrieved_at,
                        }
                        for row in rows
                    ],
                )

    def inflation(self) -> list[StoredCountryInflation]:
        query = text(
            """
            SELECT country_code, country_name, year, value, retrieved_at
            FROM country_indicators WHERE indicator = :indicator ORDER BY country_code
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"indicator": INFLATION_INDICATOR}).mappings().all()
        return [
            StoredCountryInflation(
                inflation=CountryInflation(
                    row["country_code"], row["country_name"], row["year"], row["value"]
                ),
                numeric_code=_numeric_code(row["country_code"]),
                french_name=_french_name(row["country_code"], row["country_name"]),
                retrieved_at=row["retrieved_at"],
            )
            for row in rows
        ]


class WorldInflationCollector:
    def __init__(
        self,
        client: httpx2.Client,
        repository: CountryIndicatorRepository,
        clock: Callable[[], datetime],
    ) -> None:
        self.client = client
        self.repository = repository
        self.clock = clock

    def collect(self) -> int:
        """Relit la liste des pays puis leur dernière inflation ; rien n'est remplacé si la Banque
        mondiale ne répond pas ou répond autre chose qu'attendu."""
        try:
            countries = countries_of(self._get(COUNTRIES_URL))
            rows = inflation_of(self._get(INFLATION_URL), countries)
        except (httpx2.HTTPError, ValueError, KeyError, TypeError) as error:
            _logger.warning("inflation des pays non relevée", extra={"error": type(error).__name__})
            return 0
        if rows:
            self.repository.replace_inflation(rows, self.clock())
        _logger.info("inflation des pays relevée", extra={"countries": len(rows)})
        return len(rows)

    def _get(self, url: str) -> str:
        response = self.client.get(url)
        response.raise_for_status()
        return response.text


def _french_name(alpha_3: str, fallback: str) -> str:
    """Le nom courant du pays dans la traduction française de la norme (« Corée du Sud »)."""
    country = pycountry.countries.get(alpha_3=alpha_3)
    if country is None:
        return fallback
    name = str(getattr(country, "common_name", country.name))
    return FRENCH.gettext(name)


def _numeric_code(alpha_3: str) -> str | None:
    """Le code numérique ISO 3166-1 d'un pays ; aucun pour un code hors norme (XKX, Kosovo)."""
    country = pycountry.countries.get(alpha_3=alpha_3)
    return None if country is None else str(country.numeric)

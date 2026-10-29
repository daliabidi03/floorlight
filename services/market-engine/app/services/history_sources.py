"""Lecture des fichiers d'historique réel téléchargés par `task data:download` (ADR-007 D9).

- Yahoo Finance, graphique journalier (JSON) : actions, matières premières, devises ;
- Trésor américain, taux au pair quotidiens (CSV, un fichier par année) ;
- BCE, taux zéro de la courbe AAA de la zone euro (CSV) ;
- Bundesbank, taux zéro des titres fédéraux allemands, méthode de Svensson (CSV « ; »).

Fonctions pures : un texte ou un document en entrée, des bougies ou des taux en sortie.
"""

import csv
import io
from collections import defaultdict
from collections.abc import Mapping
from datetime import UTC, date, datetime, time
from decimal import Decimal
from typing import Any
from zoneinfo import ZoneInfo

from app.domain.candles import Candle, trading_date
from app.domain.quote import round_to_tick

PERCENT = 100
MONTHS_PER_YEAR = 12


def parse_yahoo_chart(
    document: Mapping[str, Any],
    tick_size: Decimal,
    timezone: ZoneInfo,
    day_starts_at: time,
    price_scale: Decimal = Decimal(1),
) -> list[Candle]:
    """Bougies D1 d'un graphique journalier Yahoo : une par journée de bourse de la place
    (`timezone`, `day_starts_at`), comme les bougies en direct (F-MKT-11).

    Sur le CME, Yahoo ajoute le soir la séance en cours, horodatée à l'heure du téléchargement :
    elle appartient à la journée de bourse suivante (ouverte à 17:00 à Chicago), pas au jour
    civil. Les jours incomplets (valeur manquante) sont ignorés ; les prix sont multipliés par
    `price_scale` (0,01 pour une cotation en cents américains), puis arrondis au pas.
    """
    result = document["chart"]["result"][0]
    quote = result["indicators"]["quote"][0]
    candles = []
    for index, timestamp in enumerate(result.get("timestamp", [])):
        values = [quote[field][index] for field in ("open", "high", "low", "close")]
        if any(value is None for value in values):
            continue
        open_price, high, low, close = (
            round_to_tick(float(value) * float(price_scale), tick_size) for value in values
        )
        day = trading_date(datetime.fromtimestamp(timestamp, tz=UTC), timezone, day_starts_at)
        volume = quote.get("volume", [None] * (index + 1))[index]
        candles.append(
            Candle(
                open_time=datetime.combine(day, time(0), tzinfo=UTC),
                open=open_price,
                # Arrondis au pas, les extrêmes restent des extrêmes
                high=max(high, open_price, close),
                low=min(low, open_price, close),
                close=close,
                volume=int(volume) if volume is not None else 0,
            )
        )
    return candles


def treasury_maturity(label: str) -> float | None:
    """« 1 Mo » → 1/12, « 1.5 Month » → 0,125, « 10 Yr » → 10 ; None pour une autre colonne."""
    amount, _, unit = label.strip().partition(" ")
    try:
        value = float(amount)
    except ValueError:
        return None
    if unit.startswith("Mo"):
        return value / MONTHS_PER_YEAR
    if unit.startswith("Yr"):
        return value
    return None


def parse_treasury_par_yields(csv_text: str) -> dict[date, list[tuple[float, float]]]:
    """Taux au pair du Trésor par jour : [(maturité en années, taux décimal)], sans case vide."""
    curves: dict[date, list[tuple[float, float]]] = {}
    for row in csv.DictReader(io.StringIO(csv_text)):
        day = datetime.strptime(row["Date"], "%m/%d/%Y").date()
        points = [
            (maturity, float(value) / PERCENT)
            for label, value in row.items()
            if label != "Date"
            and value not in (None, "")
            and (maturity := treasury_maturity(label)) is not None
        ]
        curves[day] = sorted(points)
    return curves


def parse_ecb_spot_rates(csv_text: str) -> dict[date, list[tuple[float, float]]]:
    """Taux zéro de la courbe AAA de la BCE par jour (séries « SR_10Y », « SR_3M »…)."""
    curves: dict[date, list[tuple[float, float]]] = defaultdict(list)
    for row in csv.DictReader(io.StringIO(csv_text)):
        tenor = row["KEY"].rsplit("SR_", 1)[-1]
        if tenor.endswith("Y"):
            maturity = float(tenor[:-1])
        elif tenor.endswith("M"):
            maturity = float(tenor[:-1]) / MONTHS_PER_YEAR
        else:
            continue
        day = date.fromisoformat(row["TIME_PERIOD"])
        curves[day].append((maturity, float(row["OBS_VALUE"]) / PERCENT))
    return {day: sorted(points) for day, points in curves.items()}


# Une maturité de la Bundesbank : « R10XX » = 10 ans de durée résiduelle
BUNDESBANK_MISSING = "."


def parse_bundesbank_yields(csv_text: str) -> dict[date, list[tuple[float, float]]]:
    """Taux zéro des titres fédéraux par jour (séries BBSIS « R01XX » à « R30XX »), en décimal.
    Un jour sans valeur (« . », fin de semaine ou jour férié) est ignoré."""
    curves: dict[date, list[tuple[float, float]]] = defaultdict(list)
    reader = csv.DictReader(io.StringIO(csv_text.lstrip("\ufeff")), delimiter=";")
    for row in reader:
        value = row["OBS_VALUE"]
        if value in (None, "", BUNDESBANK_MISSING):
            continue
        maturity = float(row["BBK_SEIS_MATURITY"].removeprefix("R").removesuffix("XX"))
        curves[date.fromisoformat(row["TIME_PERIOD"])].append((maturity, float(value) / PERCENT))
    return {day: sorted(points) for day, points in curves.items()}

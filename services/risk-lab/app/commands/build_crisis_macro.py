"""Prépare les séries macroéconomiques des crises rejouées et des liens entre variables (EXT-163,
EXT-166, ADR-095), sur le poste.

Questionne la Banque mondiale (WDI, CC BY 4.0) pour les pays des crises, l'EIA (Energy
Information Administration) pour le prix du Brent (domaine public), et Eurostat (CC BY 4.0) pour
les rendements des emprunts d'État à 10 ans des pays de la crise des dettes souveraines.
Garde les réponses brutes, datées, dans `data/raw/risk-lab/macro-world/`, et écrit un extrait
léger et versionné dans `app/data/macro-world.csv` : les modèles tournent ensuite sans réseau.

    uv run --project ../../libs/datasets python -m app.commands.build_crisis_macro ../../data

L'API de la Banque mondiale répond lentement (plus d'une minute par requête, constaté le
18/11/2026) : une requête par indicateur, tous les pays ensemble, avec un long délai.
"""

import csv
import html
import json
import re
import sys
import urllib.request
from datetime import UTC, datetime
from pathlib import Path

FIRST_YEAR = 1990
LAST_YEAR = 2025
TIMEOUT_SECONDS = 420
ATTEMPTS = 3
DECADE = 10
OUTPUT = Path(__file__).resolve().parents[1] / "data" / "macro-world.csv"
# Les pays des crises rejouées (ADR-095 D2) : codes ISO de la Banque mondiale ; EMU = zone euro.
# Le second groupe arrive le 20/11/2026 (EXT-187, ADR-097 D4) : ses réponses sont gardées à part,
# pour que les séries du premier groupe, déjà téléchargées, ne changent pas
COUNTRY_GROUPS = (
    (("TUN", "USA", "THA", "KOR", "IDN", "GRC", "ITA", "ESP", "PRT", "EMU", "CHE", "NGA"), ""),
    (("RUS", "GBR"), "-rus-gbr"),
)
COUNTRIES = tuple(code for group, _ in COUNTRY_GROUPS for code in group)
WORLD_BANK_URL = (
    "https://api.worldbank.org/v2/country/{countries}/indicator/{indicator}"
    "?format=json&date={first}:{last}&per_page=2000"
)
WORLD_BANK_INDICATORS = {
    "gdp_growth": "NY.GDP.MKTP.KD.ZG",
    "unemployment": "SL.UEM.TOTL.ZS",
    "inflation": "FP.CPI.TOTL.ZG",
    "exchange_rate": "PA.NUS.FCRF",
    "equity_return": "CM.MKT.INDX.ZG",
    "lending_rate": "FR.INR.LEND",
    "tourism_receipts": "ST.INT.RCPT.CD",
}
# Prix annuel moyen du Brent, publié par l'EIA (domaine public) : tableau par décennie
EIA_BRENT_URL = "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=RBRTE&f=A"
# Rendements des emprunts d'État à 10 ans (critère de convergence de l'UEM), Eurostat, CC BY 4.0
EUROSTAT_YIELDS_URL = (
    "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/irt_lt_mcby_a"
    "?geo=EL&geo=IT&geo=ES&geo=PT&format=JSON&lang=en"
)
EUROSTAT_TO_WORLD_BANK = {"EL": "GRC", "IT": "ITA", "ES": "ESP", "PT": "PRT"}
# Rendement des emprunts d'État britanniques à 10 ans, moyenne annuelle (Banque d'Angleterre, série
# IUAAMNPY, Open Government Licence v3.0)
BOE_YIELD_URL = (
    "https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes"
    "&Datefrom=01/Jan/1990&Dateto=31/Dec/2025&SeriesCodes=IUAAMNPY&CSVF=TN&UsingCodes=Y&VPD=Y&VFD=N"
)
USER_AGENT = {"User-Agent": "floorlight-datasets"}
# La Banque d'Angleterre ne répond pas à un client sans navigateur déclaré
BROWSER_AGENT = {"User-Agent": "Mozilla/5.0 (floorlight-datasets)"}


def _get(url: str, headers: dict[str, str] = USER_AGENT) -> bytes:
    """Trois essais : l'API de la Banque mondiale laisse parfois une requête sans réponse."""
    for attempt in range(1, ATTEMPTS + 1):
        request = urllib.request.Request(url, headers=headers)  # noqa: S310
        try:
            with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:  # noqa: S310
                return bytes(response.read())
        except TimeoutError:
            if attempt == ATTEMPTS:
                raise
            sys.stdout.write(f"essai {attempt} sans réponse, nouvel essai\n")
    raise TimeoutError(url)


def _world_bank(raw: Path, name: str, indicator: str) -> dict[tuple[str, int], float]:
    """Une série pour tous les pays, une requête par groupe ; chaque réponse brute est gardée."""
    values: dict[tuple[str, int], float] = {}
    for countries, suffix in COUNTRY_GROUPS:
        target = raw / f"wdi-{indicator}{suffix}.json"
        if not target.exists():
            url = WORLD_BANK_URL.format(
                countries=";".join(countries), indicator=indicator, first=FIRST_YEAR, last=LAST_YEAR
            )
            target.write_bytes(_get(url))
            sys.stdout.write(f"{datetime.now(UTC):%H:%M:%S} {name}{suffix} téléchargé\n")
        rows = json.loads(target.read_text())[1] or []
        values |= {
            (row["countryiso3code"], int(row["date"])): float(row["value"])
            for row in rows
            if row["value"] is not None
        }
    return values


def _brent(raw: Path) -> dict[int, float]:
    """Le prix annuel moyen du Brent (USD le baril), tel que l'EIA le publie par décennie."""
    target = raw / "eia-RBRTE-annual.html"
    if not target.exists():
        target.write_bytes(_get(EIA_BRENT_URL))
    text = html.unescape(re.sub(r"<[^>]+>", " ", target.read_text(errors="ignore")))
    prices: dict[int, float] = {}
    decades = re.findall(r"(\d{4})'s((?:\s+\d+\.\d+)+)", text)
    # Un prix a toujours des décimales : l'étiquette de la décennie suivante n'en est pas un. La
    # première décennie du tableau commence en cours de route (1987) ; la dernière s'arrête en cours
    for index, (decade, values) in enumerate(decades):
        numbers = [float(value) for value in values.split()]
        first = int(decade) + DECADE - len(numbers) if index == 0 else int(decade)
        for offset, price in enumerate(numbers):
            if FIRST_YEAR <= first + offset <= LAST_YEAR:
                prices[first + offset] = price
    return prices


def _eurostat_yields(raw: Path) -> dict[tuple[str, int], float]:
    """Le rendement annuel des emprunts d'État à 10 ans, par pays (format JSON-stat)."""
    target = raw / "eurostat-irt_lt_mcby_a.json"
    if not target.exists():
        target.write_bytes(_get(EUROSTAT_YIELDS_URL))
    dataset = json.loads(target.read_text())
    geos = dataset["dimension"]["geo"]["category"]["index"]
    times = dataset["dimension"]["time"]["category"]["index"]
    # Les dimensions avant « geo » (fréquence, série) n'ont qu'une valeur :
    # l'indice d'une valeur est donc géo fois le nombre d'années, plus l'année
    yields: dict[tuple[str, int], float] = {}
    for geo, geo_index in geos.items():
        for time, time_index in times.items():
            value = dataset["value"].get(str(geo_index * len(times) + time_index))
            if value is not None and FIRST_YEAR <= int(time) <= LAST_YEAR:
                yields[(EUROSTAT_TO_WORLD_BANK[geo], int(time))] = float(value)
    return yields


def _annual_mean(points: dict[int, list[float]]) -> dict[int, float]:
    return {year: sum(values) / len(values) for year, values in points.items() if values}


def _boe_long_rate(raw: Path) -> dict[tuple[str, int], float]:
    """Le rendement à 10 ans du Royaume-Uni, moyenne annuelle publiée par la Banque d'Angleterre."""
    target = raw / "boe-IUAAMNPY.csv"
    if not target.exists():
        target.write_bytes(_get(BOE_YIELD_URL, BROWSER_AGENT))
    yields: dict[tuple[str, int], float] = {}
    for row in csv.DictReader(target.read_text().splitlines()):
        year = int(row["DATE"][-4:])
        if FIRST_YEAR <= year <= LAST_YEAR:
            yields[("GBR", year)] = float(row["IUAAMNPY"])
    return yields


def main() -> None:
    raw = Path(sys.argv[1]) / "raw/risk-lab/macro-world"
    raw.mkdir(parents=True, exist_ok=True)
    series = {
        name: _world_bank(raw, name, indicator) for name, indicator in WORLD_BANK_INDICATORS.items()
    }
    brent = _brent(raw)
    series["long_rate"] = _eurostat_yields(raw) | _boe_long_rate(raw)
    (raw / "manifest.json").write_text(
        json.dumps(
            {
                "retrieved": datetime.now(UTC).date().isoformat(),
                "world_bank": WORLD_BANK_INDICATORS,
                "countries": COUNTRIES,
                "eia": EIA_BRENT_URL,
                "eurostat": EUROSTAT_YIELDS_URL,
                "boe": BOE_YIELD_URL,
            },
            indent=2,
        )
    )
    columns = [*WORLD_BANK_INDICATORS, "long_rate", "brent_usd"]
    with OUTPUT.open("w", newline="") as output:
        writer = csv.writer(output, lineterminator="\n")
        writer.writerow(["country", "year", *columns])
        for country in COUNTRIES:
            for year in range(FIRST_YEAR, LAST_YEAR + 1):
                values = [
                    series[name].get((country, year))
                    for name in [*WORLD_BANK_INDICATORS, "long_rate"]
                ]
                values.append(brent.get(year))
                if all(value is None for value in values):
                    continue
                writer.writerow(
                    [country, year, *("" if value is None else round(value, 3) for value in values)]
                )
    sys.stdout.write(f"{OUTPUT.name} écrit\n")


if __name__ == "__main__":
    main()

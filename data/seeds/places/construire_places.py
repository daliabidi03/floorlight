"""Construit `places_du_monde.json` (EXT-24, ADR-043) : toutes les places, depuis les listes officielles.

Sources, toutes gratuites :
- ISO 10383 (codes MIC), publiée par l'autorité d'enregistrement : nom, pays, ville, site ;
- la page des membres de la World Federation of Exchanges ;
- `exchange_calendars` (Apache-2.0) : horaires et jours fermés, quand la bibliothèque couvre la place ;
- Natural Earth, Populated Places (domaine public) : coordonnées de la ville ;
- Yahoo Finance : vérifie le symbole de l'indice principal, et donne son dernier cours (ADR-010).

Usage (hors des projets du dépôt, la bibliothèque n'est utilisée qu'ici) :
    uvx --from exchange_calendars==4.13.2 python construire_places.py <cache> <sortie.json>
"""

import csv
import datetime as dt
import html
import io
import json
import pathlib
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

import exchange_calendars as xcals
import pandas as pd

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from table_des_places import PLACES, Place  # noqa: E402

MIC_URL = "https://www.iso20022.org/sites/default/files/ISO10383_MIC/ISO10383_MIC.csv"
WFE_URL = "https://www.world-exchanges.org/membership-events"
CITIES_URL = (
    "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
    "ne_10m_populated_places_simple.geojson"
)
YAHOO_URL = "https://query1.finance.yahoo.com/v8/finance/chart/{symbol}?range=1y&interval=1d"
TRADING_DAYS_PER_YEAR = 252
MIN_SESSIONS_FOR_VOLATILITY = 20
# Valeur de départ d'un indice quand l'historique est trop court (instrument_definition.INDEX_START)
INDEX_START_VOLATILITY = 0.18
USER_AGENT = "Mozilla/5.0 (compatible; floorlight-catalogue)"
START, END = "2026-01-01", "2027-12-31"
SAMPLE_START, SAMPLE_END = "2026-06-01", "2026-06-30"
WEEKDAYS = ("MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN")
PRE_OPEN_MINUTES = 60
YAHOO_PAUSE_SECONDS = 1.5

# Les places déjà au catalogue : leur code, et l'indice qu'elles suivent déjà
EXISTING_MARKETS = {
    "XNYS": ("NYSE", "SPX"),
    "XNAS": ("NASDAQ", "IXIC"),
    "XLON": ("LSE", "FTSE100"),
    "XHKG": ("HKEX", "HSI"),
    "XTUN": ("BVMT", "TUNINDEX"),
    "XNSE": ("NSE", "NIFTY50"),
    "XBOM": ("NSE", "SENSEX"),
    "XETR": ("XETRA", "DAX"),
    "XPAR": ("EURONEXT_PARIS", "CAC40"),
    "XTKS": ("TSE", "N225"),
    "XSWX": ("SIX", "SMI"),
    "XAMS": ("EURONEXT_AMSTERDAM", "AEX"),
    "XMIL": ("BORSA_ITALIANA", "FTSEMIB"),
    "XMAD": ("BME", "IBEX35"),
    "XBRU": ("EURONEXT_BRUSSELS", "BEL20"),
    "BVMF": ("SAO_PAULO", "IBOV"),
    "XKRX": ("KRX", "KOSPI"),
    "XHEL": ("NASDAQ_HELSINKI", None),
    "XTAI": ("TWSE", "TAIEX"),
    "XCBO": ("CBOE_BZX", "VIX"),
    "XCME": ("CME_GLOBEX", None),
}
# Les symboles dont le nom Yahoo ne se réduit pas à des lettres
SYMBOL_OF = {
    "000001.SS": "SSEC",
    "399001.SZ": "SZSEC",
    "^SET.BK": "SET",
    "^TASI.SR": "TASI",
    "^TA125.TA": "TA125",
    "^J200.JO": "J200",
    "PSEI.PS": "PSEI",
    "DFMGI.AE": "DFMGI",
    "FADGI.FGI": "FADGI",
    "OBX.OL": "OBX",
    "PSI20.LS": "PSI20",
    "GD.AT": "ATG",
    "WIG20.WA": "WIG20",
    "^BUX.BD": "BUX",
    "XU100.IS": "XU100",
}
# Ville de la liste ISO → nom dans Natural Earth, quand ils diffèrent
CITY_ALIASES = {
    "MEXICO": "Mexico City",
    "KUWAIT": "Kuwait City",
    "PANAMA": "Panama City",
    "COPENHAGEN": "København",
    "CHITTAGONG": "Chattogram",
    "NICOSIA (LEFKOSIA)": "Nicosia",
    "PASIG CITY": "Manila",
    "JERSEY CITY": "New York",
    "EDEN ISLAND": "Victoria",
    "ASTANA": "Nur-Sultan",
    # Lot 9 : l'ISO 10383 écrit ces villes autrement que Natural Earth
    "NASAU": "Nassau",
    "GUATEMALA": "Guatemala City",
    "GEORGETOWN": "George Town",
    "LAO": "Vientiane",
    "ULAAN BAATAR": "Ulaanbaatar",
    "EL SALVADOR": "San Salvador",
    "PORT OF SPAIN": "Port-of-Spain",
}


def fetch(url: str, cache: pathlib.Path, name: str) -> bytes:
    path = cache / name
    if path.exists():
        return path.read_bytes()
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=60) as response:  # noqa: S310
        body: bytes = response.read()
    path.write_bytes(body)
    return body


def mic_records(cache: pathlib.Path) -> dict[str, dict[str, str]]:
    text = fetch(MIC_URL, cache, "ISO10383_MIC.csv").decode("utf-8-sig")
    return {row["MIC"]: row for row in csv.DictReader(io.StringIO(text)) if row["STATUS"] == "ACTIVE"}


def wfe_members(cache: pathlib.Path) -> set[str]:
    page = fetch(WFE_URL, cache, "wfe-members.html").decode("utf-8", "ignore")
    text = re.sub(r"<script.*?</script>|<style.*?</style>", "", page, flags=re.S)
    return {html.unescape(line).strip() for line in re.sub(r"<[^>]+>", "\n", text).split("\n")}


def plain(text: str) -> str:
    decomposed = unicodedata.normalize("NFD", text)
    return "".join(c for c in decomposed if not unicodedata.combining(c)).casefold().strip()


def city_coordinates(cache: pathlib.Path) -> dict[tuple[str, str], tuple[str, float, float]]:
    data = json.loads(fetch(CITIES_URL, cache, "populated-places.geojson"))
    places: dict[tuple[str, str], tuple[str, float, float]] = {}
    for feature in data["features"]:
        item = feature["properties"]
        key = (plain(item["name"]), (item.get("iso_a2") or "").upper())
        known = places.get(key)
        rank = float(item.get("scalerank", 10))
        if known is None or rank < 3:
            places[key] = (item["name"], float(item["latitude"]), float(item["longitude"]))
    return places


def city_name(city: str) -> str:
    """Une ville absente de Natural Earth, écrite comme les autres : « St. Peter Port »."""
    return " ".join(word.capitalize() for word in city.split())


def clean_name(name: str) -> str:
    """La liste ISO écrit en capitales : le nom d'usage, sans crier."""
    words = name.strip().split()
    return " ".join(w if len(w) <= 3 and w.isalpha() and w != "THE" else w.capitalize() for w in words)


def website_of(record: dict[str, str]) -> str | None:
    site = record["WEBSITE"].strip().lower()
    if not site:
        return None
    return site if site.startswith("http") else f"https://{site}"


def schedule_of(calendar_name: str) -> dict[str, object] | None:
    # Une bibliothèque ne connaît pas toujours 2027 : le calendrier s'arrête alors où elle s'arrête
    for calendar_end in ("2028-01-31", "2026-12-31"):
        try:
            calendar = xcals.get_calendar(calendar_name, start="2025-12-01", end=calendar_end)
        except ValueError:
            continue
        except NotImplementedError:
            break
        last_session = min(pd.Timestamp(END), calendar.last_session)
        return _schedule_from(calendar, calendar_name, last_session.date().isoformat())
    print(f"calendrier indisponible : {calendar_name}")
    return None


def _schedule_from(
    calendar: xcals.ExchangeCalendar, calendar_name: str, last_day: str
) -> dict[str, object] | None:
    if calendar.tz is None:
        return None
    sample = calendar.sessions_in_range(SAMPLE_START, SAMPLE_END)
    windows: dict[str, list[dict[str, object]]] = {}
    for session in sample:
        day = WEEKDAYS[session.weekday()]
        if day in windows:
            continue
        opens = calendar.session_open(session).tz_convert(calendar.tz)
        closes = calendar.session_close(session).tz_convert(calendar.tz)
        if opens.date() != closes.date():
            return None  # séance à cheval sur deux jours : hors du modèle de cette liste
        has_break = calendar.session_has_break(session)
        if has_break:
            pause = calendar.session_break_start(session).tz_convert(calendar.tz)
            resume = calendar.session_break_end(session).tz_convert(calendar.tz)
            windows[day] = [
                {
                    "opens": f"{day} {opens:%H:%M}",
                    "closes": f"{day} {pause:%H:%M}",
                    "preOpenMinutes": PRE_OPEN_MINUTES,
                },
                {"opens": f"{day} {resume:%H:%M}", "closes": f"{day} {closes:%H:%M}"},
            ]
        else:
            windows[day] = [
                {
                    "opens": f"{day} {opens:%H:%M}",
                    "closes": f"{day} {closes:%H:%M}",
                    "preOpenMinutes": PRE_OPEN_MINUTES,
                }
            ]
    open_weekdays = {WEEKDAYS.index(day) for day in windows}
    sessions = calendar.sessions_in_range(START, last_day)
    closed = [
        day.date().isoformat()
        for day in pd.date_range(START, last_day)
        if day.weekday() in open_weekdays and day not in sessions
    ]
    early = {
        session.date().isoformat(): calendar.session_close(session).tz_convert(calendar.tz).strftime("%H:%M")
        for session in calendar.early_closes
        if START <= session.strftime("%Y-%m-%d") <= last_day
    }
    return {
        "timezone": str(calendar.tz),
        "windows": [window for day in WEEKDAYS for window in windows.get(day, [])],
        "calendarSource": f"exchange_calendars {xcals.__version__} (licence Apache-2.0), calendrier {calendar_name}",
        "calendarUntil": last_day,
        "closedDates": sorted(closed),
        "earlyCloses": dict(sorted(early.items())),
    }


def yahoo_quote(symbol: str, cache: pathlib.Path) -> dict[str, object] | None:
    name = "yahoo-" + re.sub(r"[^A-Za-z0-9]", "_", symbol) + ".json"
    url = YAHOO_URL.format(symbol=urllib.parse.quote(symbol))
    try:
        if not (cache / name).exists():
            time.sleep(YAHOO_PAUSE_SECONDS)
        body = json.loads(fetch(url, cache, name))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
        return None
    results = (body.get("chart") or {}).get("result") or []
    if not results:
        return None
    meta = results[0]["meta"]
    closes = [value for value in (results[0].get("indicators", {}).get("quote") or [{}])[0].get("close") or [] if value]
    price = meta.get("regularMarketPrice")
    moment = meta.get("regularMarketTime")
    if not price or not moment or not meta.get("currency"):
        return None
    return {
        "price": str(price),
        "volatility": volatility_of(closes),
        "asOf": dt.datetime.fromtimestamp(moment, dt.UTC).date().isoformat(),
        "currency": meta["currency"].upper(),
        "instrumentType": meta.get("instrumentType"),
    }


def volatility_of(closes: list[float]) -> float:
    """Volatilité annualisée des rendements simples sur un an (F-RSK-01, n - 1, racine de 252)."""
    if len(closes) < MIN_SESSIONS_FOR_VOLATILITY:
        return INDEX_START_VOLATILITY
    returns = [closes[i] / closes[i - 1] - 1 for i in range(1, len(closes))]
    mean = sum(returns) / len(returns)
    variance = sum((value - mean) ** 2 for value in returns) / (len(returns) - 1)
    return round((variance * TRADING_DAYS_PER_YEAR) ** 0.5, 2)


def symbol_of(yahoo: str) -> str:
    return SYMBOL_OF.get(yahoo) or re.sub(r"[^A-Z0-9]", "", yahoo.split(".")[0].upper())


def index_of(place: Place, has_hours: bool, cache: pathlib.Path) -> dict[str, object] | None:
    """L'indice principal : déjà au catalogue, à importer si Yahoo répond, sinon seulement nommé."""
    if place.mic in EXISTING_MARKETS and EXISTING_MARKETS[place.mic][1] is not None:
        return {"status": "IN_CATALOGUE", "name": place.index_name, "symbol": EXISTING_MARKETS[place.mic][1]}
    if place.index_name is None:
        return None
    if place.index_symbol is None:
        return {"status": "NAMED_ONLY", "name": place.index_name, "symbol": None}
    if not has_hours:
        # Sans horaires, Floorlight ne saurait pas dire si le cours est d'aujourd'hui (ADR-043 D3)
        return {"status": "NAMED_ONLY", "name": place.index_name, "symbol": None}
    quote = yahoo_quote(place.index_symbol, cache)
    if quote is None:
        return {"status": "NAMED_ONLY", "name": place.index_name, "symbol": None}
    return {
        "status": "IMPORTED",
        "name": place.index_name,
        "symbol": symbol_of(place.index_symbol),
        "historySymbol": place.index_symbol,
        **quote,
    }


def place_row(
    place: Place,
    records: dict[str, dict[str, str]],
    members: set[str],
    cities: dict[tuple[str, str], tuple[str, float, float]],
    cache: pathlib.Path,
) -> dict[str, object]:
    record = records[place.mic]
    if place.wfe_name is not None and place.wfe_name not in members:
        raise SystemExit(f"{place.wfe_name} n'est pas sur la page de la WFE : à revoir")
    country = record["ISO COUNTRY CODE (ISO 3166)"]
    city = record["CITY"].strip()
    match = cities.get((plain(CITY_ALIASES.get(city, city)), country))
    code = EXISTING_MARKETS.get(place.mic, (None, None))[0]
    schedule = schedule_of(place.calendar) if place.calendar and code is None else None
    return {
        "mic": place.mic,
        "name": place.wfe_name or clean_name(record["MARKET NAME-INSTITUTION DESCRIPTION"]),
        "isoName": record["MARKET NAME-INSTITUTION DESCRIPTION"],
        "countryCode": country,
        "city": match[0] if match else city_name(city),
        "latitude": match[1] if match else None,
        "longitude": match[2] if match else None,
        "timezone": place.timezone,
        "website": website_of(record),
        "isWfeMember": place.wfe_name is not None,
        "marketCode": code,
        "schedule": schedule,
        "index": index_of(place, schedule is not None or code is not None, cache),
    }


def main() -> None:
    cache, output = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    cache.mkdir(parents=True, exist_ok=True)
    records, members = mic_records(cache), wfe_members(cache)
    unknown = [place.mic for place in PLACES if place.mic not in records]
    if unknown:
        raise SystemExit(f"Codes MIC absents de la liste ISO : {unknown}")
    cities = city_coordinates(cache)
    rows = [place_row(place, records, members, cities, cache) for place in PLACES]
    built_at = dt.datetime.now(dt.UTC).strftime("%Y-%m-%d")
    document = {
        "description": "Les places du monde (EXT-24) : construit par data/seeds/places/construire_places.py.",
        "builtAt": built_at,
        "sources": [
            {"name": "ISO 10383, codes MIC", "url": "https://www.iso20022.org/market-identifier-codes", "licence": "liste publique de l'autorité d'enregistrement"},
            {"name": "World Federation of Exchanges, membres", "url": WFE_URL, "licence": "page publique, noms seulement"},
            {"name": f"exchange_calendars {xcals.__version__}", "url": "https://github.com/gerrymanoim/exchange_calendars", "licence": "Apache-2.0"},
            {"name": "Natural Earth, Populated Places", "url": "https://www.naturalearthdata.com/", "licence": "domaine public"},
        ],
        "places": rows,
    }
    output.write_text(json.dumps(document, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(len(rows), "places ;", sum(1 for r in rows if r["schedule"] or r["marketCode"]), "avec horaires ;",
          sum(1 for r in rows if (r["index"] or {}).get("status") == "IMPORTED"), "indices à importer ;",
          sum(1 for r in rows if (r["index"] or {}).get("status") == "NAMED_ONLY"), "indices seulement nommés ;",
          sum(1 for r in rows if r["latitude"] is None), "sans coordonnées")


if __name__ == "__main__":
    main()

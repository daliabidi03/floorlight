"""Catalogue élargi sur 20 places, indices de référence et calendriers des places (TRD-01, étape B).

Révision : 0014
Précédente : 0013
Créée le : 2026-10-28

- 15 nouvelles places : Nasdaq, Euronext Amsterdam, Xetra, SIX, Tokyo, Hong Kong, Taïwan, Corée,
  Inde (NSE), Brésil (B3), Bourse de Tunis, céréales du CBOT, café et sucre d'ICE Futures U.S.,
  bons du Trésor tunisiens. Tokyo et Hong Kong ont une pause de midi (deux séances par jour).
- Jours fermés et séances écourtées de chaque place (`alembic/data/calendriers_…json`).
- Nouvelle classe INDEX : S&P 500, Euro Stoxx 50 et TUNINDEX se suivent mais ne se négocient pas.
- 21 actions, 9 paires de devises (dont USD/TND et EUR/TND), 5 matières premières, 3 obligations.
- `provider_price_scale` : Yahoo cote le blé, le maïs, le café et le sucre en cents américains
  (USX) ; Floorlight les affiche en dollars (prix multiplié par 0,01).
- `reference_price_source` : d'où vient le prix de départ de chaque instrument.

Données relevées le 28/10/2026 :
- prix de départ, volatilité réalisée sur un an et volume quotidien moyen (60 dernières séances) :
  Yahoo Finance, graphique journalier jusqu'au 27/10/2026 (28/10 pour Tokyo, Séoul et le Forex) ;
  volatilités arrondies au centième ;
- USD/TND : la série de Yahoo contient des sauts isolés (volatilité calculée de 20 %, sans rapport
  avec un dinar géré par la BCT) ; on retient 6 %, l'ordre de grandeur d'EUR/USD et d'EUR/TND ;
- TUNINDEX : aucune source libre de cotations ; simulé à partir de sa clôture du 02/10/2026,
  18 703,05 points (Tunisie Valeurs, cité par AllAfrica le 03/10/2026), volatilité 10 % (ordre de
  grandeur, sans historique libre pour la mesurer) ;
- obligations : prix calculés sur les courbes de la migration 0003 ; écart de crédit du BTP :
  taux à 10 ans de l'Italie moins celui de l'Allemagne en septembre 2026 (BCE, statistiques de
  convergence IRS : 4,362 % moins 3,473 % = 89 points de base) ;
- courbe du dinar : SYNTHÉTIQUE (aucune courbe publiée sous licence libre) ; taux court de 7 %,
  le taux directeur de la BCT maintenu le 29/07/2026, et taux long de 9,5 % (ordre de grandeur) ;
- notes de l'Italie et de la Tunisie : agences citées avec leur date et leur source.
"""

import json
from collections.abc import Sequence
from datetime import date
from pathlib import Path

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision: str = "0014"
down_revision: str | None = "0013"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

CALENDARS_FILE = Path(__file__).parent.parent / "data" / "calendriers_des_places_2026_2027.json"
WEEKDAYS = ("MON", "TUE", "WED", "THU", "FRI")
YAHOO_REFERENCE = "Yahoo Finance, dernier cours du 27/10/2026"
YAHOO_ASIA_REFERENCE = "Yahoo Finance, dernier cours du 28/10/2026"
CURVE_REFERENCE = "Calculé sur la courbe des taux du 27/10/2026 (Nelson-Siegel)"
CURVE_REFERENCE_EUR = "Calculé sur la courbe AAA de la BCE du 26/10/2026 (Nelson-Siegel)"
SYNTHETIC_CURVE_REFERENCE = "Calculé sur une courbe des taux synthétique (dinar tunisien)"
TUNINDEX_REFERENCE = (
    "Clôture du 02/10/2026 (Tunisie Valeurs, citée par AllAfrica le 03/10/2026) ; "
    "aucune source libre de cotations"
)
EXISTING_REFERENCE_DATE = date(2026, 10, 27)


def weekday_sessions(opens: str, closes: str, pre_open_minutes: int = 0) -> list[dict[str, object]]:
    """Une séance par jour ouvré, du lundi au vendredi."""
    return [
        {"opens": f"{day} {opens}", "closes": f"{day} {closes}", "preOpenMinutes": pre_open_minutes}
        for day in WEEKDAYS
    ]


def overnight_sessions(
    opens: str, closes: str, pre_open_minutes: int = 0
) -> list[dict[str, object]]:
    """Séance du soir au lendemain matin, du dimanche soir au vendredi matin."""
    evenings = ("SUN", "MON", "TUE", "WED", "THU")
    return [
        {
            "opens": f"{evening} {opens}",
            "closes": f"{morning} {closes}",
            "preOpenMinutes": pre_open_minutes if evening == "SUN" else 0,
        }
        for evening, morning in zip(evenings, WEEKDAYS, strict=True)
    ]


# Simplifications des horaires, affichées dans la fiche de la place
SCHEDULE_NOTES = {
    "SAO_PAULO": (
        "Horaires de mars à novembre (10:00-17:00). De novembre à mars, B3 prolonge sa séance "
        "jusqu'à 18:00 : non simulé."
    ),
    "BVMT": (
        "Horaires d'hiver (09:00-14:00). L'été et pendant le ramadan, la séance va de 09:00 à "
        "12:00 : non simulé."
    ),
    "BONDS_TND": "Horaires de la Bourse de Tunis, en hiver.",
}

# (code, nom, fuseau, séances, début de la journée de bourse)
NEW_MARKETS: list[tuple[str, str, str, list[dict[str, object]], str | None]] = [
    ("NASDAQ", "Nasdaq", "America/New_York", weekday_sessions("09:30", "16:00", 330), None),
    (
        "EURONEXT_AMSTERDAM",
        "Euronext Amsterdam",
        "Europe/Amsterdam",
        weekday_sessions("09:00", "17:30", 105),
        None,
    ),
    ("XETRA", "Xetra (Francfort)", "Europe/Berlin", weekday_sessions("09:00", "17:30", 60), None),
    (
        "SIX",
        "SIX Swiss Exchange (Zurich)",
        "Europe/Zurich",
        weekday_sessions("09:00", "17:30", 180),
        None,
    ),
    (
        "TSE",
        "Bourse de Tokyo",
        "Asia/Tokyo",
        weekday_sessions("09:00", "11:30", 60) + weekday_sessions("12:30", "15:30", 25),
        None,
    ),
    (
        "HKEX",
        "Bourse de Hong Kong",
        "Asia/Hong_Kong",
        weekday_sessions("09:30", "12:00", 30) + weekday_sessions("13:00", "16:00"),
        None,
    ),
    ("TWSE", "Bourse de Taïwan", "Asia/Taipei", weekday_sessions("09:00", "13:30", 30), None),
    ("KRX", "Bourse de Corée", "Asia/Seoul", weekday_sessions("09:00", "15:30", 30), None),
    (
        "NSE",
        "National Stock Exchange of India",
        "Asia/Kolkata",
        weekday_sessions("09:15", "15:30", 15),
        None,
    ),
    # B3 suit l'heure d'été américaine : 10:00-17:00 de mars à novembre, 10:00-18:00 l'hiver.
    # Seuls les horaires d'été sont modélisés (simplification signalée dans la fiche de la place).
    (
        "SAO_PAULO",
        "B3 (São Paulo)",
        "America/Sao_Paulo",
        weekday_sessions("10:00", "17:00", 15),
        None,
    ),
    # Horaires d'hiver de la Bourse de Tunis : pré-ouverture 08:30, séance 09:00-14:00 ;
    # les horaires d'été et du ramadan (09:00-12:00) ne sont pas modélisés.
    (
        "BVMT",
        "Bourse de Tunis (BVMT)",
        "Africa/Tunis",
        weekday_sessions("09:00", "14:00", 30),
        None,
    ),
    (
        "CBOT_GRAINS",
        "CBOT (CME Globex), céréales",
        "America/Chicago",
        overnight_sessions("19:00", "07:45", 60) + weekday_sessions("08:30", "13:20"),
        "19:00",
    ),
    (
        "ICE_US_COFFEE",
        "ICE Futures U.S., café Arabica",
        "America/New_York",
        weekday_sessions("04:15", "13:30"),
        None,
    ),
    (
        "ICE_US_SUGAR",
        "ICE Futures U.S., sucre n° 11",
        "America/New_York",
        weekday_sessions("03:30", "13:00"),
        None,
    ),
    (
        "BONDS_TND",
        "Bons du Trésor tunisiens (BTA)",
        "Africa/Tunis",
        weekday_sessions("09:00", "14:00"),
        None,
    ),
]

MARKET_ORDER = (
    "NYSE",
    "NASDAQ",
    "EURONEXT_PARIS",
    "EURONEXT_AMSTERDAM",
    "XETRA",
    "SIX",
    "TSE",
    "HKEX",
    "TWSE",
    "KRX",
    "NSE",
    "SAO_PAULO",
    "BVMT",
    "CME_GLOBEX",
    "CBOT_GRAINS",
    "ICE_US_COFFEE",
    "ICE_US_SUGAR",
    "FOREX",
    "BONDS_US",
    "BONDS_EUR",
    "BONDS_TND",
)

EQUITY_DESCRIPTION = "Action : une part du capital de l'entreprise, cotée en bourse."
BOND_DESCRIPTION = (
    "Obligation d'État : un prêt à l'État, qui verse un coupon fixe chaque année puis rembourse "
    "100 % du nominal à l'échéance. Émission type, choisie pour l'apprentissage."
)
INDEX_DESCRIPTION = (
    "Indice : la valeur moyenne d'un panier d'actions, pondérée par leur taille en bourse. "
    "Il ne s'achète pas : il sert de point de comparaison pour un portefeuille."
)


def equity(
    symbol: str,
    name: str,
    market: str,
    currency: str,
    sector: str,
    price: str,
    history: str,
    tick: str = "0.01",
    reference: str = YAHOO_REFERENCE,
) -> dict[str, object]:
    return {
        "symbol": symbol,
        "name": name,
        "asset_class": "EQUITY",
        "market_code": market,
        "currency": currency,
        "tick_size": tick,
        "description": EQUITY_DESCRIPTION,
        "attributes": {"sector": sector},
        "history_symbol": history,
        "reference_price": price,
        "reference_price_source": reference,
        "reference_price_as_of": EXISTING_REFERENCE_DATE,
        "provider_price_scale": "1",
    }


def commodity(
    symbol: str,
    name: str,
    market: str,
    tick: str,
    unit: str,
    price: str,
    history: str,
    description: str,
    scale: str = "1",
) -> dict[str, object]:
    return {
        "symbol": symbol,
        "name": name,
        "asset_class": "COMMODITY",
        "market_code": market,
        "currency": "USD",
        "tick_size": tick,
        "description": description,
        "attributes": {"unit": unit},
        "history_symbol": history,
        "reference_price": price,
        "reference_price_source": YAHOO_REFERENCE,
        "reference_price_as_of": EXISTING_REFERENCE_DATE,
        "provider_price_scale": scale,
    }


def currency_pair(
    base: str, quote: str, name: str, tick: str, price: str, history: str
) -> dict[str, object]:
    return {
        "symbol": f"{base}{quote}",
        "name": name,
        "asset_class": "FOREX",
        "market_code": "FOREX",
        "currency": quote,
        "tick_size": tick,
        "description": (
            f"Paire de devises : prix d'1 {base} exprimé en {quote}. "
            "Monter signifie que la première devise s'apprécie."
        ),
        "attributes": {"baseCurrency": base, "quoteCurrency": quote},
        "history_symbol": history,
        "reference_price": price,
        "reference_price_source": "Yahoo Finance, cours du 28/10/2026",
        "reference_price_as_of": date(2026, 10, 28),
        "provider_price_scale": "1",
    }


def bond(
    symbol: str,
    name: str,
    market: str,
    currency: str,
    terms: tuple[str, str, int],
    issuer: tuple[str, str],
    credit_spread_bps: int,
    price: str,
    reference: str,
) -> dict[str, object]:
    coupon_rate, maturity, coupon_frequency = terms
    issuer_name, issuer_country = issuer
    return {
        "symbol": symbol,
        "name": name,
        "asset_class": "BOND",
        "market_code": market,
        "currency": currency,
        "tick_size": "0.001",
        "description": BOND_DESCRIPTION,
        "attributes": {
            "issuer": issuer_name,
            "issuerCountry": issuer_country,
            "couponRate": coupon_rate,
            "maturityDate": maturity,
            "couponFrequency": coupon_frequency,
            "faceValue": "100",
            "curveCurrency": currency,
            "creditSpreadBps": credit_spread_bps,
            "isRepresentativeIssue": True,
        },
        "history_symbol": None,
        "reference_price": price,
        "reference_price_source": reference,
        "reference_price_as_of": EXISTING_REFERENCE_DATE,
        "provider_price_scale": "1",
    }


def index(
    symbol: str,
    name: str,
    market: str,
    currency: str,
    price: str,
    history: str | None,
    reference: str,
    as_of: date,
) -> dict[str, object]:
    return {
        "symbol": symbol,
        "name": name,
        "asset_class": "INDEX",
        "market_code": market,
        "currency": currency,
        "tick_size": "0.01",
        "description": INDEX_DESCRIPTION,
        "attributes": {},
        "history_symbol": history,
        "reference_price": price,
        "reference_price_source": reference,
        "reference_price_as_of": as_of,
        "provider_price_scale": "1",
    }


TECHNOLOGY = "Technologies de l'information"
SEMICONDUCTORS = "Semi-conducteurs"
ONLINE_RETAIL = "Commerce en ligne"

NEW_INSTRUMENTS = [
    equity("AAPL", "Apple", "NASDAQ", "USD", TECHNOLOGY, "347.10", "AAPL"),
    equity("MSFT", "Microsoft", "NASDAQ", "USD", TECHNOLOGY, "531.33", "MSFT"),
    equity("AMZN", "Amazon", "NASDAQ", "USD", ONLINE_RETAIL, "253.10", "AMZN"),
    equity("XOM", "ExxonMobil", "NYSE", "USD", "Énergie", "179.91", "XOM"),
    equity("JNJ", "Johnson & Johnson", "NYSE", "USD", "Santé", "268.73", "JNJ"),
    equity("CAT", "Caterpillar", "NYSE", "USD", "Industrie", "713.31", "CAT"),
    equity("MC", "LVMH", "EURONEXT_PARIS", "EUR", "Luxe", "388.25", "MC.PA"),
    equity("SAP", "SAP", "XETRA", "EUR", TECHNOLOGY, "213.15", "SAP.DE"),
    equity("SIE", "Siemens", "XETRA", "EUR", "Industrie", "266.20", "SIE.DE"),
    equity("ASML", "ASML", "EURONEXT_AMSTERDAM", "EUR", SEMICONDUCTORS, "1470.00", "ASML.AS"),
    equity("NESN", "Nestlé", "SIX", "CHF", "Consommation de base", "83.25", "NESN.SW"),
    equity(
        "7203",
        "Toyota Motor",
        "TSE",
        "JPY",
        "Automobile",
        "3051",
        "7203.T",
        "1",
        YAHOO_ASIA_REFERENCE,
    ),
    equity(
        "6758",
        "Sony Group",
        "TSE",
        "JPY",
        "Électronique grand public",
        "3957",
        "6758.T",
        "1",
        YAHOO_ASIA_REFERENCE,
    ),
    equity("0700", "Tencent", "HKEX", "HKD", "Services de communication", "385.20", "0700.HK"),
    equity("9988", "Alibaba", "HKEX", "HKD", ONLINE_RETAIL, "97.00", "9988.HK"),
    equity("2330", "TSMC", "TWSE", "TWD", SEMICONDUCTORS, "2400", "2330.TW", "5"),
    equity(
        "005930",
        "Samsung Electronics",
        "KRX",
        "KRW",
        SEMICONDUCTORS,
        "242000",
        "005930.KS",
        "500",
        YAHOO_ASIA_REFERENCE,
    ),
    equity(
        "RELIANCE", "Reliance Industries", "NSE", "INR", "Énergie", "1196.20", "RELIANCE.NS", "0.05"
    ),
    equity("INFY", "Infosys", "NSE", "INR", TECHNOLOGY, "1163.00", "INFY.NS", "0.05"),
    equity("PETR4", "Petrobras", "SAO_PAULO", "BRL", "Énergie", "52.79", "PETR4.SA"),
    equity("VALE3", "Vale", "SAO_PAULO", "BRL", "Matériaux (mines)", "63.00", "VALE3.SA"),
    bond(
        "UST-2031",
        "Trésor US 4,00 % 2031",
        "BONDS_US",
        "USD",
        ("0.04", "2031-10-31", 2),
        ("Trésor des États-Unis", "US"),
        0,
        "95.743",
        CURVE_REFERENCE,
    ),
    bond(
        "BTP-2036",
        "BTP Italie 3,85 % 2036",
        "BONDS_EUR",
        "EUR",
        ("0.0385", "2036-02-01", 2),
        ("Ministère de l'Économie et des Finances (Italie)", "IT"),
        89,
        "96.794",
        CURVE_REFERENCE_EUR,
    ),
    bond(
        "TN-2033",
        "BTA Tunisie 8,50 % 2033 (simulé)",
        "BONDS_TND",
        "TND",
        ("0.085", "2033-03-15", 1),
        ("Trésor tunisien (bons du Trésor assimilables)", "TN"),
        0,
        "97.337",
        SYNTHETIC_CURVE_REFERENCE,
    ),
    commodity(
        "BZ",
        "Pétrole brut Brent",
        "CME_GLOBEX",
        "0.01",
        "baril",
        "113.88",
        "BZ=F",
        "Pétrole brut de la mer du Nord, référence mondiale, contrat à terme en dollars par baril.",
    ),
    commodity(
        "ZW",
        "Blé (CBOT)",
        "CBOT_GRAINS",
        "0.0025",
        "boisseau",
        "6.1025",
        "ZW=F",
        "Blé tendre américain, contrat à terme en dollars par boisseau (27,2 kg).",
        "0.01",
    ),
    commodity(
        "ZC",
        "Maïs (CBOT)",
        "CBOT_GRAINS",
        "0.0025",
        "boisseau",
        "4.4875",
        "ZC=F",
        "Maïs américain, contrat à terme en dollars par boisseau (25,4 kg).",
        "0.01",
    ),
    commodity(
        "KC",
        "Café Arabica",
        "ICE_US_COFFEE",
        "0.0005",
        "livre",
        "2.9375",
        "KC=F",
        "Café Arabica, contrat à terme en dollars par livre (454 g).",
        "0.01",
    ),
    commodity(
        "SB",
        "Sucre brut n° 11",
        "ICE_US_SUGAR",
        "0.0001",
        "livre",
        "0.1920",
        "SB=F",
        "Sucre de canne brut, contrat à terme en dollars par livre (454 g).",
        "0.01",
    ),
    currency_pair(
        "AUD", "USD", "Dollar australien / Dollar américain", "0.00001", "0.70378", "AUDUSD=X"
    ),
    currency_pair(
        "USD", "CAD", "Dollar américain / Dollar canadien", "0.00001", "1.40325", "CAD=X"
    ),
    currency_pair(
        "USD", "HKD", "Dollar américain / Dollar de Hong Kong", "0.00001", "7.84473", "HKD=X"
    ),
    currency_pair("USD", "TWD", "Dollar américain / Dollar de Taïwan", "0.001", "32.409", "TWD=X"),
    currency_pair("USD", "KRW", "Dollar américain / Won sud-coréen", "0.01", "1343.34", "KRW=X"),
    currency_pair("USD", "INR", "Dollar américain / Roupie indienne", "0.001", "95.220", "INR=X"),
    currency_pair("USD", "BRL", "Dollar américain / Real brésilien", "0.0001", "5.3580", "BRL=X"),
    currency_pair("USD", "TND", "Dollar américain / Dinar tunisien", "0.0001", "3.0125", "TND=X"),
    currency_pair("EUR", "TND", "Euro / Dinar tunisien", "0.0001", "3.3501", "EURTND=X"),
    index(
        "SPX",
        "S&P 500",
        "NYSE",
        "USD",
        "7722.60",
        "^GSPC",
        YAHOO_REFERENCE,
        EXISTING_REFERENCE_DATE,
    ),
    index(
        "SX5E",
        "Euro Stoxx 50",
        "XETRA",
        "EUR",
        "6164.69",
        "^STOXX50E",
        YAHOO_REFERENCE,
        EXISTING_REFERENCE_DATE,
    ),
    index(
        "TUNINDEX",
        "TUNINDEX",
        "BVMT",
        "TND",
        "18703.05",
        None,
        TUNINDEX_REFERENCE,
        date(2026, 10, 2),
    ),
]

# Ordre d'affichage dans chaque onglet : par place, des États-Unis à l'Asie
DISPLAY_ORDER = (
    *("KO", "JPM", "IBM", "XOM", "JNJ", "CAT", "AAPL", "MSFT", "AMZN"),
    *("TTE", "SAN", "AIR", "MC", "SAP", "SIE", "ASML", "NESN"),
    *("7203", "6758", "0700", "9988", "2330", "005930", "RELIANCE", "INFY", "PETR4", "VALE3"),
    *("UST-2028", "UST-2031", "UST-2035", "UST-2055", "BUND-2035", "OAT-2036", "BTP-2036"),
    "TN-2033",
    *("CL", "BZ", "NG", "GC", "SI", "HG", "ZW", "ZC", "KC", "SB"),
    *("EURUSD", "GBPUSD", "USDJPY", "USDCHF", "EURGBP", "AUDUSD", "USDCAD"),
    *("USDHKD", "USDTWD", "USDKRW", "USDINR", "USDBRL", "USDTND", "EURTND"),
    *("SPX", "SX5E", "TUNINDEX"),
)

EQUITY_JUMPS = {"jumpIntensity": 0.5, "jumpMean": -0.04, "jumpVolatility": 0.06}
# Un indice diversifié bouge moins qu'une action seule, mais connaît aussi les krachs
INDEX_JUMPS = {"jumpIntensity": 0.3, "jumpMean": -0.05, "jumpVolatility": 0.05}


def merton(volatility: float, average_daily_volume: int) -> tuple[str, dict[str, float]]:
    parameters = {"drift": 0.06, "volatility": volatility, **EQUITY_JUMPS}
    return "MERTON", {**parameters, "averageDailyVolume": average_daily_volume}


def index_model(volatility: float) -> tuple[str, dict[str, float]]:
    parameters = {"drift": 0.06, "volatility": volatility, **INDEX_JUMPS}
    return "MERTON", {**parameters, "averageDailyVolume": 0}


def gbm(volatility: float) -> tuple[str, dict[str, float]]:
    return "GBM", {"drift": 0.0, "volatility": volatility, "averageDailyVolume": 0}


def mean_reverting(
    long_term_price: float, volatility: float, average_daily_volume: int
) -> tuple[str, dict[str, float]]:
    return "MEAN_REVERTING", {
        "meanReversion": 1.0,
        "longTermPrice": long_term_price,
        "volatility": volatility,
        "averageDailyVolume": average_daily_volume,
    }


YIELD_CURVE: tuple[str, dict[str, float]] = ("YIELD_CURVE", {"averageDailyVolume": 0})

PARAMETERS = {
    "AAPL": merton(0.24, 40_971_417),
    "MSFT": merton(0.32, 22_546_297),
    "AMZN": merton(0.34, 35_247_050),
    "XOM": merton(0.26, 13_314_583),
    "JNJ": merton(0.20, 6_856_220),
    "CAT": merton(0.40, 2_580_037),
    "MC": merton(0.29, 565_430),
    "SAP": merton(0.41, 2_242_401),
    "SIE": merton(0.33, 968_601),
    "ASML": merton(0.42, 552_586),
    "NESN": merton(0.23, 3_060_861),
    "7203": merton(0.31, 26_628_692),
    "6758": merton(0.33, 15_701_888),
    "0700": merton(0.33, 22_086_274),
    "9988": merton(0.44, 76_175_867),
    "2330": merton(0.32, 22_451_801),
    "005930": merton(0.76, 20_613_102),
    "RELIANCE": merton(0.21, 12_393_129),
    "INFY": merton(0.31, 11_252_283),
    "PETR4": merton(0.30, 49_451_543),
    "VALE3": merton(0.28, 25_080_250),
    "UST-2031": YIELD_CURVE,
    "BTP-2036": YIELD_CURVE,
    "TN-2033": YIELD_CURVE,
    "BZ": mean_reverting(113.88, 0.54, 38_652),
    "ZW": mean_reverting(6.1025, 0.28, 61_942),
    "ZC": mean_reverting(4.4875, 0.21, 180_851),
    "KC": mean_reverting(2.9375, 0.40, 11_300),
    "SB": mean_reverting(0.1920, 0.28, 96_432),
    "AUDUSD": gbm(0.08),
    "USDCAD": gbm(0.04),
    "USDHKD": gbm(0.01),
    "USDTWD": gbm(0.05),
    "USDKRW": gbm(0.10),
    "USDINR": gbm(0.07),
    "USDBRL": gbm(0.14),
    "USDTND": gbm(0.06),
    "EURTND": gbm(0.05),
    "SPX": index_model(0.13),
    "SX5E": index_model(0.15),
    "TUNINDEX": index_model(0.10),
}

TND_CURVE = {
    "currency": "TND",
    "curve_date": date(2026, 10, 28),
    "level": 0.095,
    "slope": -0.025,
    "curvature": 0.0,
    "decay_time": 2.0,
    "source": (
        "Courbe SYNTHÉTIQUE du dinar tunisien : taux court de 7 % (taux directeur de la BCT, "
        "maintenu le 29/07/2026) et taux long de 9,5 % (ordre de grandeur) ; aucune courbe "
        "des BTA publiée sous licence libre"
    ),
}

# Prix de départ des instruments de la migration 0002
CATALOGUE_REFERENCES = [
    (
        ("KO", "JPM", "IBM", "TTE", "SAN", "AIR", "CL", "NG", "GC", "SI", "HG"),
        YAHOO_REFERENCE,
    ),
    (("EURUSD", "GBPUSD", "USDJPY", "USDCHF", "EURGBP"), YAHOO_REFERENCE),
    (("UST-2028", "UST-2035", "UST-2055"), CURVE_REFERENCE),
    (("OAT-2036", "BUND-2035"), CURVE_REFERENCE_EUR),
]

# (pays, agence, note, perspective, dernière décision ou revue, source, adresse)
IL_SOLE = (
    "https://en.ilsole24ore.com/art/"
    "sp-updates-italias-rating-expected-to-be-confirmed-as-went-the-other-reviews-2026-AIVBLj4C"
)
RATINGS = [
    ("IT", "SP_GLOBAL", "BBB+", "POSITIVE", "2026-01-30", "Il Sole 24 Ore, 15/05/2026", IL_SOLE),
    ("IT", "MOODYS", "Baa2", "STABLE", "2025-11-21", "Il Sole 24 Ore, 15/05/2026", IL_SOLE),
    ("IT", "FITCH", "BBB+", "STABLE", "2026-03-13", "Il Sole 24 Ore, 15/05/2026", IL_SOLE),
    (
        "TN",
        "FITCH",
        "B-",
        "STABLE",
        "2026-01-28",
        "La Presse de Tunisie, 01/02/2026",
        "https://www.lapresse.tn/2026/02/01/"
        "notation-fitch-de-la-tunisie-ce-que-revele-vraiment-la-stabilite-du-b-selon-chkandali/",
    ),
    (
        "TN",
        "MOODYS",
        "Caa1",
        "STABLE",
        "2025-02-28",
        "Tunisie Numérique",
        "https://www.tunisienumerique.com/la-tunisie-se-prepare-a-la-prochaine-evaluation-par-moodys/",
    ),
]

USDA_WASDE = "https://www.usda.gov/oce/commodity/wasde"
ICO_REPORT = "https://ico.org/resources/coffee-market-report/"
ISO_SUGAR = "https://www.isosugar.org/publications"
EIA_STEO = "https://www.eia.gov/outlooks/steo/"
IEA_OIL_MARKET_REPORT = "https://www.iea.org/reports/oil-market-report-october-2026"

# (instrument, côté, facteur, explication, effet sur le prix, publication, adresse)
FACTORS = [
    (
        "BZ",
        "SUPPLY",
        "Production de l'OPEP+ et de la mer du Nord",
        "Le Brent sert de référence au pétrole vendu en Europe, en Afrique et au Moyen-Orient.",
        "Quotas réduits ou champs à l'arrêt : moins d'offre, prix en hausse.",
        "AIE, Oil Market Report",
        IEA_OIL_MARKET_REPORT,
    ),
    (
        "BZ",
        "FINANCIAL",
        "Écart avec le WTI",
        "Le Brent, transporté par bateau, coûte en général plus cher que le WTI américain.",
        "Écart qui se creuse : tension sur l'offre hors des États-Unis.",
        "EIA, Short-Term Energy Outlook",
        EIA_STEO,
    ),
    (
        "BZ",
        "DEMAND",
        "Croissance mondiale et tensions géopolitiques",
        "Une crise dans une région productrice fait craindre une rupture des livraisons.",
        "Crise ou croissance plus forte : prix en hausse.",
        "AIE, Oil Market Report",
        IEA_OIL_MARKET_REPORT,
    ),
    (
        "ZW",
        "SUPPLY",
        "Récoltes des grands exportateurs",
        "Russie, Union européenne, Canada, États-Unis et Australie exportent l'essentiel du blé.",
        "Sécheresse ou mauvaise récolte : moins d'offre, prix en hausse.",
        "USDA, rapport WASDE (offre et demande mondiales, chaque mois)",
        USDA_WASDE,
    ),
    (
        "ZW",
        "STOCKS",
        "Stocks de fin de campagne",
        "Le rapport de l'USDA compare les stocks prévus en fin de saison à ceux de l'an passé.",
        "Stocks en baisse : crainte de manque, prix en hausse.",
        "USDA, rapport WASDE",
        USDA_WASDE,
    ),
    (
        "ZW",
        "DEMAND",
        "Importations de l'Afrique du Nord et du Moyen-Orient",
        "L'Égypte, l'Algérie et la Tunisie comptent parmi les grands importateurs de blé.",
        "Achats en hausse : demande en hausse, prix en hausse.",
        "USDA, rapport WASDE",
        USDA_WASDE,
    ),
    (
        "ZC",
        "SUPPLY",
        "Météo de l'été américain",
        "Les États-Unis produisent environ un tiers du maïs mondial ; la floraison de juillet "
        "décide du rendement.",
        "Été chaud et sec : rendement en baisse, prix en hausse.",
        "USDA, rapport WASDE",
        USDA_WASDE,
    ),
    (
        "ZC",
        "DEMAND",
        "Éthanol et alimentation animale",
        "Le maïs nourrit le bétail et sert à fabriquer l'éthanol mélangé à l'essence.",
        "Pétrole cher : plus d'éthanol, demande de maïs en hausse.",
        "USDA, rapport WASDE",
        USDA_WASDE,
    ),
    (
        "KC",
        "SUPPLY",
        "Récolte du Brésil",
        "Le Brésil produit plus d'un tiers du café ; une gelée ou une sécheresse y pèse sur "
        "l'offre mondiale.",
        "Gel ou sécheresse au Brésil : moins d'offre, prix en hausse.",
        "Organisation internationale du café, Coffee Market Report",
        ICO_REPORT,
    ),
    (
        "KC",
        "DEMAND",
        "Consommation mondiale",
        "La demande progresse lentement mais régulièrement, portée par l'Asie.",
        "Demande en hausse face à une offre stable : prix en hausse.",
        "Organisation internationale du café, Coffee Market Report",
        ICO_REPORT,
    ),
    (
        "SB",
        "SUPPLY",
        "Récoltes du Brésil et de l'Inde",
        "Le Brésil et l'Inde produisent l'essentiel du sucre exporté ; la mousson compte en Inde.",
        "Mousson faible ou sécheresse : moins d'offre, prix en hausse.",
        "Organisation internationale du sucre, publications",
        ISO_SUGAR,
    ),
    (
        "SB",
        "DEMAND",
        "Sucre ou éthanol au Brésil",
        "Les usines brésiliennes choisissent entre sucre et éthanol selon ce qui rapporte le plus.",
        "Éthanol plus rentable : moins de sucre produit, prix en hausse.",
        "Organisation internationale du sucre, publications",
        ISO_SUGAR,
    ),
]


def _calendar_of(code: str, calendars: dict[str, dict[str, object]]) -> dict[str, object]:
    calendar = calendars.get(code)
    if calendar is None:
        return {}
    return {
        "closedDates": calendar["closedDates"],
        "earlyCloses": calendar["earlyCloses"],
        "calendarSource": calendar["source"],
        "calendarUntil": calendar["until"],
    }


def upgrade() -> None:
    calendars = json.loads(CALENDARS_FILE.read_text(encoding="utf-8"))["markets"]
    connection = op.get_bind()

    op.execute("ALTER TABLE instruments DROP CONSTRAINT instruments_asset_class_check")
    op.execute(
        """
        ALTER TABLE instruments ADD CONSTRAINT instruments_asset_class_check
            CHECK (asset_class IN ('EQUITY', 'BOND', 'COMMODITY', 'FOREX', 'INDEX'))
        """
    )
    op.execute(
        """
        ALTER TABLE instruments
            ADD COLUMN provider_price_scale   numeric(12, 6) NOT NULL DEFAULT 1
                CHECK (provider_price_scale > 0),
            ADD COLUMN reference_price_source text
        """
    )
    for symbols, reference in CATALOGUE_REFERENCES:
        connection.exec_driver_sql(
            "UPDATE instruments SET reference_price_source = %s WHERE symbol = ANY(%s)",
            (reference, list(symbols)),
        )
    # Instruments ajoutés par l'administrateur avant cette migration
    op.execute(
        "UPDATE instruments SET reference_price_source = "
        "'Saisi par l''administrateur, ou calculé sur la courbe des taux pour une obligation' "
        "WHERE reference_price_source IS NULL"
    )
    op.execute("ALTER TABLE instruments ALTER COLUMN reference_price_source SET NOT NULL")

    for code, calendar in calendars.items():
        connection.exec_driver_sql(
            "UPDATE markets SET schedule = schedule || %s::jsonb WHERE code = %s",
            (json.dumps(_calendar_of(code, {code: calendar})), code),
        )
    markets = sa.table(
        "markets",
        sa.column("code"),
        sa.column("name"),
        sa.column("timezone"),
        sa.column("schedule", JSONB),
        sa.column("display_order"),
    )
    op.bulk_insert(
        markets,
        [
            {
                "code": code,
                "name": name,
                "timezone": timezone,
                "schedule": {
                    "windows": windows,
                    **({"tradingDayStartsAt": day_starts_at} if day_starts_at else {}),
                    **_calendar_of(code, calendars),
                    **({"note": SCHEDULE_NOTES[code]} if code in SCHEDULE_NOTES else {}),
                },
                "display_order": 0,
            }
            for code, name, timezone, windows, day_starts_at in NEW_MARKETS
        ],
    )
    for order, code in enumerate(MARKET_ORDER, start=1):
        connection.exec_driver_sql(
            "UPDATE markets SET display_order = %s WHERE code = %s", (order, code)
        )

    instruments = sa.table(
        "instruments",
        sa.column("symbol"),
        sa.column("name"),
        sa.column("asset_class"),
        sa.column("market_code"),
        sa.column("currency"),
        sa.column("tick_size", sa.Numeric),
        sa.column("lot_size", sa.Numeric),
        sa.column("description"),
        sa.column("attributes", JSONB),
        sa.column("history_symbol"),
        sa.column("reference_price", sa.Numeric),
        sa.column("reference_price_as_of", sa.Date),
        sa.column("reference_price_source"),
        sa.column("provider_price_scale", sa.Numeric),
        sa.column("display_order"),
    )
    op.bulk_insert(
        instruments,
        [{**row, "lot_size": "1", "display_order": 0} for row in NEW_INSTRUMENTS],
    )
    # Les instruments ajoutés par l'administrateur gardent leur place, après ceux du catalogue
    connection.exec_driver_sql(
        "UPDATE instruments SET display_order = display_order + %s "
        "WHERE symbol <> ALL(%s) AND display_order > 0",
        (len(DISPLAY_ORDER), list(DISPLAY_ORDER)),
    )
    for order, symbol in enumerate(DISPLAY_ORDER, start=1):
        connection.exec_driver_sql(
            "UPDATE instruments SET display_order = %s WHERE symbol = %s", (order, symbol)
        )

    parameters = sa.table(
        "simulation_parameters",
        sa.column("symbol"),
        sa.column("model"),
        sa.column("parameters", JSONB),
    )
    op.bulk_insert(
        parameters,
        [
            {"symbol": symbol, "model": model, "parameters": values}
            for symbol, (model, values) in PARAMETERS.items()
        ],
    )
    curves = sa.table(
        "yield_curves",
        sa.column("currency"),
        sa.column("curve_date", sa.Date),
        sa.column("level"),
        sa.column("slope"),
        sa.column("curvature"),
        sa.column("decay_time"),
        sa.column("source"),
    )
    op.bulk_insert(curves, [TND_CURVE])
    connection.exec_driver_sql(
        "INSERT INTO curve_parameters (currency, mean_reversion, level_volatility, "
        "slope_volatility, curvature_volatility) VALUES ('TND', 0.5, 0.008, 0.010, 0.015)"
    )
    for row in RATINGS:
        connection.exec_driver_sql(
            "INSERT INTO issuer_ratings (issuer_country, agency, rating, outlook, decided_on, "
            "source_name, source_url) VALUES (%s, %s, %s, %s, %s, %s, %s)",
            row,
        )
    positions: dict[str, int] = {}
    for symbol, *content in FACTORS:
        positions[symbol] = positions.get(symbol, 0) + 1
        connection.exec_driver_sql(
            "INSERT INTO commodity_factors (symbol, position, side, title, explanation, "
            "price_effect, reference_name, reference_url) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
            (symbol, positions[symbol], *content),
        )


def downgrade() -> None:
    new_symbols = [str(row["symbol"]) for row in NEW_INSTRUMENTS]
    connection = op.get_bind()
    for table in ("commodity_factors", "candles", "simulation_parameters"):
        connection.exec_driver_sql(
            f"DELETE FROM {table} WHERE symbol = ANY(%s)",  # noqa: S608 : nom de table constant
            (new_symbols,),
        )
    op.execute("DELETE FROM issuer_ratings WHERE issuer_country IN ('IT', 'TN')")
    op.execute("DELETE FROM curve_parameters WHERE currency = 'TND'")
    op.execute("DELETE FROM yield_curves WHERE currency = 'TND'")
    connection.exec_driver_sql("DELETE FROM instruments WHERE symbol = ANY(%s)", (new_symbols,))
    connection.exec_driver_sql(
        "DELETE FROM markets WHERE code = ANY(%s)", ([code for code, *_ in NEW_MARKETS],)
    )
    op.execute(
        "UPDATE markets SET schedule = schedule - 'closedDates' - 'earlyCloses' "
        "- 'calendarSource' - 'calendarUntil'"
    )
    op.execute(
        "ALTER TABLE instruments DROP COLUMN reference_price_source, "
        "DROP COLUMN provider_price_scale"
    )
    op.execute("ALTER TABLE instruments DROP CONSTRAINT instruments_asset_class_check")
    op.execute(
        """
        ALTER TABLE instruments ADD CONSTRAINT instruments_asset_class_check
            CHECK (asset_class IN ('EQUITY', 'BOND', 'COMMODITY', 'FOREX'))
        """
    )

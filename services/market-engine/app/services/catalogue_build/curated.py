"""Instruments du catalogue élargi qui ne viennent pas d'une liste de constituants (ADR-016 D4).

Devises, matières premières, indices suivis et obligations : choisis par Floorlight, chacun avec
sa place, sa source de prix et le délai que cette source publie. Les nouvelles places sont
décrites ici aussi (horaires, délai publié, pas de cotation par défaut).

Sources des horaires et des délais :
- horaires des places d'actions : bibliothèque `exchange_calendars` 4.13.2 (Apache-2.0) ;
- cacao, coton, jus d'orange : pages des contrats d'ICE Futures U.S. (ice.com/products), lues
  le 30/10/2026 ;
- délais publiés par Yahoo Finance : « Exchanges and data providers on Yahoo Finance »
  (help.yahoo.com/kb/SLN2310.html), lue le 30/10/2026. Une place absente de la page : délai non
  publié (`None`), jamais deviné (ADR-010 D4).
"""

from dataclasses import dataclass
from decimal import Decimal


@dataclass(frozen=True, slots=True)
class NewMarket:
    code: str
    name: str
    timezone: str
    opens: str
    closes: str
    pre_open_minutes: int
    is_overnight: bool
    region: str
    currency: str
    default_tick: Decimal
    yahoo_delay_minutes: int | None
    calendar: str


# Six places d'actions et trois marchés à terme d'ICE Futures U.S.
NEW_MARKETS: tuple[NewMarket, ...] = (
    NewMarket(
        "LSE",
        "London Stock Exchange",
        "Europe/London",
        "08:00",
        "16:30",
        10,
        False,
        "EUROPE",
        "GBP",
        Decimal("0.01"),
        20,
        "XLON",
    ),
    NewMarket(
        "BORSA_ITALIANA",
        "Euronext Milan (Borsa Italiana)",
        "Europe/Rome",
        "09:00",
        "17:30",
        60,
        False,
        "EUROPE",
        "EUR",
        Decimal("0.01"),
        20,
        "XMIL",
    ),
    NewMarket(
        "BME",
        "Bolsa de Madrid (BME)",
        "Europe/Madrid",
        "09:00",
        "17:30",
        30,
        False,
        "EUROPE",
        "EUR",
        Decimal("0.01"),
        15,
        "XMAD",
    ),
    NewMarket(
        "EURONEXT_BRUSSELS",
        "Euronext Bruxelles",
        "Europe/Brussels",
        "09:00",
        "17:30",
        105,
        False,
        "EUROPE",
        "EUR",
        Decimal("0.01"),
        15,
        "XBRU",
    ),
    NewMarket(
        "NASDAQ_HELSINKI",
        "Nasdaq Helsinki",
        "Europe/Helsinki",
        "10:00",
        "18:30",
        15,
        False,
        "EUROPE",
        "EUR",
        Decimal("0.01"),
        0,
        "XHEL",
    ),
    NewMarket(
        "CBOE_BZX",
        "Cboe BZX (actions américaines)",
        "America/New_York",
        "09:30",
        "16:00",
        0,
        False,
        "AMERICAS",
        "USD",
        Decimal("0.01"),
        None,
        "XNYS",
    ),
    NewMarket(
        "ICE_US_COCOA",
        "ICE Futures U.S., cacao",
        "America/New_York",
        "04:45",
        "13:30",
        0,
        False,
        "COMMODITIES",
        "USD",
        Decimal("1"),
        30,
        "IEPA",
    ),
    NewMarket(
        "ICE_US_COTTON",
        "ICE Futures U.S., coton n° 2",
        "America/New_York",
        "21:00",
        "14:20",
        90,
        True,
        "COMMODITIES",
        "USD",
        Decimal("0.01"),
        30,
        "IEPA",
    ),
    NewMarket(
        "ICE_US_OJ",
        "ICE Futures U.S., jus d'orange (FCOJ-A)",
        "America/New_York",
        "08:00",
        "14:00",
        0,
        False,
        "COMMODITIES",
        "USD",
        Decimal("0.05"),
        30,
        "IEPA",
    ),
)

# Pas de cotation et délai publié des places déjà au catalogue (migrations 0002, 0014, 0015)
EXISTING_MARKET_TICKS: dict[str, Decimal] = {
    "NYSE": Decimal("0.01"),
    "NASDAQ": Decimal("0.01"),
    "EURONEXT_PARIS": Decimal("0.01"),
    "EURONEXT_AMSTERDAM": Decimal("0.01"),
    "XETRA": Decimal("0.01"),
    "SIX": Decimal("0.01"),
    "TSE": Decimal("0.1"),
    "HKEX": Decimal("0.01"),
    "NSE": Decimal("0.05"),
    "BVMT": Decimal("0.01"),
}
EXISTING_MARKET_DELAYS: dict[str, int | None] = {
    "NYSE": None,
    "NASDAQ": 0,
    "EURONEXT_PARIS": 15,
    "EURONEXT_AMSTERDAM": 15,
    "XETRA": 15,
    "SIX": 30,
    "TSE": 20,
    "HKEX": 15,
    "NSE": 0,
}
MARKET_CURRENCIES: dict[str, str] = {
    "NYSE": "USD",
    "NASDAQ": "USD",
    "EURONEXT_PARIS": "EUR",
    "EURONEXT_AMSTERDAM": "EUR",
    "XETRA": "EUR",
    "SIX": "CHF",
    "TSE": "JPY",
    "HKEX": "HKD",
    "NSE": "INR",
    "BVMT": "TND",
    **{market.code: market.currency for market in NEW_MARKETS},
}


@dataclass(frozen=True, slots=True)
class CuratedInstrument:
    """Un instrument choisi par Floorlight : symbole, nom, place, symbole chez sa source."""

    symbol: str
    name: str
    asset_class: str
    market_code: str
    yahoo_symbol: str | None
    quote_provider: str | None
    delay_minutes: int | None
    description: str
    tick: Decimal | None = None
    unit: str | None = None


def _pair(
    base: str, quote: str, yahoo: str | None, provider: str = "YAHOO_FINANCE"
) -> CuratedInstrument:
    return CuratedInstrument(
        symbol=f"{base}{quote}",
        name=f"{base}/{quote}",
        asset_class="FOREX",
        market_code="FOREX",
        yahoo_symbol=yahoo,
        quote_provider=provider,
        # Devises chez Yahoo : temps réel ; BCT : un cours officiel par jour (ADR-010 D4)
        delay_minutes=0 if provider == "YAHOO_FINANCE" else None,
        description=f"Paire de devises : prix d'une unité de {base} en {quote}.",
    )


# Paires du catalogue d'origine : USD et EUR contre le dinar, et douze paires chez Yahoo
NEW_YAHOO_PAIRS: tuple[CuratedInstrument, ...] = (
    _pair("NZD", "USD", "NZDUSD=X"),
    _pair("EUR", "JPY", "EURJPY=X"),
    _pair("EUR", "CHF", "EURCHF=X"),
    _pair("GBP", "JPY", "GBPJPY=X"),
    _pair("EUR", "AUD", "EURAUD=X"),
    _pair("EUR", "CAD", "EURCAD=X"),
    _pair("AUD", "JPY", "AUDJPY=X"),
    _pair("CHF", "JPY", "CHFJPY=X"),
    _pair("GBP", "CHF", "GBPCHF=X"),
    _pair("USD", "CNY", "CNY=X"),
    _pair("USD", "SEK", "SEK=X"),
    _pair("USD", "NOK", "NOK=X"),
    _pair("USD", "DKK", "DKK=X"),
    _pair("USD", "PLN", "PLN=X"),
    _pair("USD", "MXN", "MXN=X"),
    _pair("USD", "ZAR", "ZAR=X"),
    _pair("USD", "SGD", "SGD=X"),
    _pair("USD", "TRY", "TRY=X"),
    _pair("USD", "SAR", "SAR=X"),
    _pair("USD", "AED", "AED=X"),
)
# Cours officiels de la Banque centrale de Tunisie : devises publiées par la BCT (relevé du
# 29/10/2026), sauf USD et EUR déjà au catalogue ; le prix vient de la BCT, l'historique de départ
# est synthétique (aucun historique libre du dinar).
NEW_BCT_PAIRS: tuple[CuratedInstrument, ...] = tuple(
    _pair(currency, "TND", None, provider="BCT")
    for currency in ("GBP", "CHF", "JPY", "CAD", "SAR", "AED", "CNY", "MAD", "DZD", "LYD")
)


def _future(
    symbol: str,
    name: str,
    market: str,
    unit: str,
    tick: str,
    delay: int,
    description: str,
) -> CuratedInstrument:
    return CuratedInstrument(
        symbol=symbol,
        name=name,
        asset_class="COMMODITY",
        market_code=market,
        yahoo_symbol=f"{symbol}=F",
        quote_provider="YAHOO_FINANCE",
        delay_minutes=delay,
        description=description,
        tick=Decimal(tick),
        unit=unit,
    )


# Délais de Yahoo : NYMEX et COMEX 30 min, CBOT 10 min, ICE Futures U.S. 30 min
NEW_COMMODITIES: tuple[CuratedInstrument, ...] = (
    _future(
        "PL",
        "Platine",
        "CME_GLOBEX",
        "USD par once troy",
        "0.1",
        30,
        "Contrat à terme sur le platine (NYMEX).",
    ),
    _future(
        "PA",
        "Palladium",
        "CME_GLOBEX",
        "USD par once troy",
        "0.5",
        30,
        "Contrat à terme sur le palladium (NYMEX).",
    ),
    _future(
        "HO",
        "Fioul domestique",
        "CME_GLOBEX",
        "USD par gallon",
        "0.0001",
        30,
        "Contrat à terme sur le fioul domestique, port de New York (NYMEX).",
    ),
    _future(
        "RB",
        "Essence RBOB",
        "CME_GLOBEX",
        "USD par gallon",
        "0.0001",
        30,
        "Contrat à terme sur l'essence reformulée, port de New York (NYMEX).",
    ),
    _future(
        "ALI",
        "Aluminium",
        "CME_GLOBEX",
        "USD par tonne",
        "0.25",
        30,
        "Contrat à terme sur l'aluminium (COMEX).",
    ),
    _future(
        "HRC",
        "Acier laminé à chaud (États-Unis)",
        "CME_GLOBEX",
        "USD par tonne courte",
        "1",
        30,
        "Contrat à terme sur l'acier laminé à chaud du Midwest américain (COMEX).",
    ),
    _future(
        "ZS",
        "Soja",
        "CBOT_GRAINS",
        "USD par boisseau",
        "0.0025",
        10,
        "Contrat à terme sur les graines de soja (CBOT).",
    ),
    _future(
        "ZL",
        "Huile de soja",
        "CBOT_GRAINS",
        "USD par livre",
        "0.0001",
        10,
        "Contrat à terme sur l'huile de soja (CBOT).",
    ),
    _future(
        "ZM",
        "Tourteau de soja",
        "CBOT_GRAINS",
        "USD par tonne courte",
        "0.1",
        10,
        "Contrat à terme sur le tourteau de soja (CBOT).",
    ),
    _future(
        "ZO",
        "Avoine",
        "CBOT_GRAINS",
        "USD par boisseau",
        "0.0025",
        10,
        "Contrat à terme sur l'avoine (CBOT).",
    ),
    _future(
        "ZR",
        "Riz brut",
        "CBOT_GRAINS",
        "USD par quintal américain",
        "0.005",
        10,
        "Contrat à terme sur le riz brut (CBOT).",
    ),
    _future(
        "KE",
        "Blé dur d'hiver (Kansas)",
        "CBOT_GRAINS",
        "USD par boisseau",
        "0.0025",
        10,
        "Contrat à terme sur le blé dur rouge d'hiver (Kansas City, CBOT).",
    ),
    _future(
        "CC",
        "Cacao",
        "ICE_US_COCOA",
        "USD par tonne",
        "1",
        30,
        "Contrat à terme sur le cacao (ICE Futures U.S.).",
    ),
    _future(
        "CT",
        "Coton",
        "ICE_US_COTTON",
        "USD par livre",
        "0.0001",
        30,
        "Contrat à terme sur le coton n° 2 (ICE Futures U.S.).",
    ),
    _future(
        "OJ",
        "Jus d'orange",
        "ICE_US_OJ",
        "USD par livre",
        "0.0005",
        30,
        "Contrat à terme sur le jus d'orange concentré surgelé (ICE Futures U.S.).",
    ),
)


def _index(
    symbol: str, name: str, market: str, yahoo: str, delay: int | None, description: str
) -> CuratedInstrument:
    return CuratedInstrument(
        symbol=symbol,
        name=name,
        asset_class="INDEX",
        market_code=market,
        yahoo_symbol=yahoo,
        quote_provider="YAHOO_FINANCE",
        delay_minutes=delay,
        description=description,
    )


# Délais de Yahoo : S&P, Dow Jones et Nasdaq en temps réel ; FTSE, Hang Seng et Cboe 15 min ;
# Nikkei 30 min ; les autres indices ne figurent pas sur la page (délai non publié)
NEW_INDICES: tuple[CuratedInstrument, ...] = (
    _index(
        "DJI",
        "Dow Jones Industrial Average",
        "NYSE",
        "^DJI",
        0,
        "Indice de 30 grandes sociétés américaines, pondéré par les prix.",
    ),
    _index(
        "IXIC",
        "Nasdaq Composite",
        "NASDAQ",
        "^IXIC",
        0,
        "Indice de toutes les actions cotées au Nasdaq.",
    ),
    _index(
        "NDX",
        "Nasdaq-100",
        "NASDAQ",
        "^NDX",
        0,
        "Indice des 100 plus grandes sociétés non financières du Nasdaq.",
    ),
    _index(
        "RUT",
        "Russell 2000",
        "NYSE",
        "^RUT",
        15,
        "Indice des petites capitalisations américaines (FTSE Russell).",
    ),
    _index(
        "VIX",
        "Cboe Volatility Index (VIX)",
        "CBOE_BZX",
        "^VIX",
        15,
        "Volatilité attendue du S&P 500 sur 30 jours, tirée du prix de ses options.",
    ),
    _index(
        "STOXX600",
        "STOXX Europe 600",
        "XETRA",
        "^STOXX",
        None,
        "Indice de 600 sociétés européennes, grandes, moyennes et petites.",
    ),
    _index(
        "CAC40",
        "CAC 40",
        "EURONEXT_PARIS",
        "^FCHI",
        None,
        "Indice des 40 principales valeurs de la Bourse de Paris.",
    ),
    _index(
        "DAX",
        "DAX",
        "XETRA",
        "^GDAXI",
        None,
        "Indice des 40 principales valeurs de la Bourse de Francfort (dividendes réinvestis).",
    ),
    _index(
        "FTSE100",
        "FTSE 100",
        "LSE",
        "^FTSE",
        15,
        "Indice des 100 plus grandes capitalisations de la Bourse de Londres.",
    ),
    _index(
        "SMI",
        "Swiss Market Index (SMI)",
        "SIX",
        "^SSMI",
        None,
        "Indice des 20 principales valeurs de la Bourse suisse.",
    ),
    _index(
        "AEX",
        "AEX",
        "EURONEXT_AMSTERDAM",
        "^AEX",
        None,
        "Indice des principales valeurs de la Bourse d'Amsterdam.",
    ),
    _index(
        "BEL20",
        "BEL 20",
        "EURONEXT_BRUSSELS",
        "^BFX",
        None,
        "Indice des 20 principales valeurs de la Bourse de Bruxelles.",
    ),
    _index(
        "IBEX35",
        "IBEX 35",
        "BME",
        "^IBEX",
        None,
        "Indice des 35 principales valeurs de la Bourse de Madrid.",
    ),
    _index(
        "FTSEMIB",
        "FTSE MIB",
        "BORSA_ITALIANA",
        "FTSEMIB.MI",
        15,
        "Indice des 40 principales valeurs de la Bourse de Milan.",
    ),
    _index(
        "N225",
        "Nikkei 225",
        "TSE",
        "^N225",
        30,
        "Indice de 225 grandes sociétés de la Bourse de Tokyo, pondéré par les prix.",
    ),
    _index(
        "HSI",
        "Hang Seng Index",
        "HKEX",
        "^HSI",
        15,
        "Indice des principales valeurs de la Bourse de Hong Kong.",
    ),
    _index(
        "HSCEI",
        "Hang Seng China Enterprises",
        "HKEX",
        "^HSCE",
        15,
        "Indice des sociétés chinoises cotées à Hong Kong.",
    ),
    _index(
        "KOSPI",
        "KOSPI",
        "KRX",
        "^KS11",
        None,
        "Indice de toutes les actions ordinaires de la Bourse de Corée.",
    ),
    _index("TAIEX", "TAIEX", "TWSE", "^TWII", None, "Indice de la Bourse de Taïwan."),
    _index(
        "NIFTY50",
        "NIFTY 50",
        "NSE",
        "^NSEI",
        None,
        "Indice des 50 principales valeurs de la National Stock Exchange (Inde).",
    ),
    _index(
        "SENSEX",
        "BSE Sensex",
        "NSE",
        "^BSESN",
        None,
        "Indice de 30 grandes sociétés de la Bourse de Bombay (BSE).",
    ),
    _index(
        "NIFTYBANK",
        "NIFTY Bank",
        "NSE",
        "^NSEBANK",
        None,
        "Indice des principales banques cotées à la National Stock Exchange (Inde).",
    ),
    _index(
        "IBOV",
        "Ibovespa",
        "SAO_PAULO",
        "^BVSP",
        None,
        "Indice des principales valeurs de la B3 (São Paulo).",
    ),
)


@dataclass(frozen=True, slots=True)
class RepresentativeBond:
    """Émission type, placée sur une courbe officielle (ADR-014 D1, ADR-016 D4)."""

    symbol: str
    name: str
    issuer: str
    country: str
    currency: str
    market_code: str
    curve: str | None
    coupon_rate: Decimal
    coupon_frequency: int
    maturity: str
    credit_spread_country: str | None


def coupon_text(coupon: str) -> str:
    """Le coupon écrit à la française, sans zéro inutile : « 4.250 » → « 4,25 » ; « 3.00 » → « 3 ».

    Un coupon entier ne garde pas sa virgule (« Bund 3, % 2056 » avant la correction du 12/11/2026).
    """
    return coupon.rstrip("0").rstrip(".").replace(".", ",")


def _ust(year: int, maturity: str, coupon: str) -> RepresentativeBond:
    return RepresentativeBond(
        f"UST-{year}",
        f"Trésor US {coupon_text(coupon)} % {year}",
        "Trésor des États-Unis",
        "US",
        "USD",
        "BONDS_US",
        "US_TREASURY",
        Decimal(coupon) / 100,
        2,
        maturity,
        None,
    )


def _bund(year: int, maturity: str, coupon: str) -> RepresentativeBond:
    return RepresentativeBond(
        f"BUND-{year}",
        f"Bund {coupon_text(coupon)} % {year}",
        "Finanzagentur (Allemagne)",
        "DE",
        "EUR",
        "BONDS_EUR",
        "BUNDESBANK_YIELD_CURVE",
        Decimal(coupon) / 100,
        1,
        maturity,
        None,
    )


def _euro(
    symbol: str,
    label: str,
    issuer: str,
    country: str,
    maturity: str,
    coupon: str,
    frequency: int = 1,
) -> RepresentativeBond:
    year = maturity[:4]
    return RepresentativeBond(
        symbol,
        f"{label} {coupon_text(coupon)} % {year}",
        issuer,
        country,
        "EUR",
        "BONDS_EUR",
        "ECB_YIELD_CURVE",
        Decimal(coupon) / 100,
        frequency,
        maturity,
        country,
    )


# Coupons proches des taux du moment pour l'échéance (émissions types, pas des titres réels)
NEW_BONDS: tuple[RepresentativeBond, ...] = (
    _ust(2027, "2027-10-31", "3.625"),
    _ust(2029, "2029-10-15", "3.750"),
    _ust(2033, "2033-08-15", "4.125"),
    _ust(2045, "2045-11-15", "4.625"),
    _bund(2028, "2028-09-15", "2.000"),
    _bund(2031, "2031-08-15", "2.250"),
    _bund(2033, "2033-02-15", "2.400"),
    _bund(2041, "2041-07-04", "2.750"),
    _bund(2056, "2056-08-15", "3.000"),
    _euro("OAT-2028", "OAT", "Agence France Trésor", "FR", "2028-11-25", "2.500"),
    _euro("OAT-2031", "OAT", "Agence France Trésor", "FR", "2031-11-25", "2.750"),
    _euro("OAT-2056", "OAT", "Agence France Trésor", "FR", "2056-05-25", "3.750"),
    _euro(
        "BTP-2028",
        "BTP",
        "Ministère de l'Économie et des Finances (Italie)",
        "IT",
        "2028-08-01",
        "2.800",
        2,
    ),
    _euro(
        "BTP-2031",
        "BTP",
        "Ministère de l'Économie et des Finances (Italie)",
        "IT",
        "2031-08-01",
        "3.200",
        2,
    ),
    _euro("SPGB-2036", "Bono", "Tesoro Público (Espagne)", "ES", "2036-04-30", "3.250"),
    _euro("DSL-2035", "DSL", "Dutch State Treasury Agency (Pays-Bas)", "NL", "2035-07-15", "2.750"),
    _euro("OLO-2036", "OLO", "Agence fédérale de la Dette (Belgique)", "BE", "2036-06-22", "3.000"),
    _euro(
        "RAGB-2035",
        "RAGB",
        "Österreichische Bundesfinanzierungsagentur (Autriche)",
        "AT",
        "2035-10-20",
        "2.900",
    ),
    _euro("PGB-2035", "OT", "IGCP (Portugal)", "PT", "2035-10-15", "3.000"),
    _euro("IGB-2035", "IGB", "NTMA (Irlande)", "IE", "2035-10-18", "2.800"),
    _euro("RFGB-2035", "RFGB", "Valtiokonttori (Finlande)", "FI", "2035-04-15", "2.900"),
    _euro("GGB-2035", "GGB", "PDMA (Grèce)", "GR", "2035-06-15", "3.375"),
    RepresentativeBond(
        "TN-2030",
        "BTA 8 % 2030",
        "Trésor tunisien (bons du Trésor assimilables)",
        "TN",
        "TND",
        "BONDS_TND",
        None,
        Decimal("0.08"),
        1,
        "2030-04-15",
        None,
    ),
)

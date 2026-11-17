"""Les zones géographiques du catalogue (EXT-143) : où une position expose le portefeuille.

Une seule classification, comme les secteurs (ADR-016 D3) : cinq zones économiques, plus « Mondial »
pour ce qui n'a pas de pays (une devise échangée de gré à gré, une matière première). Une place est
rangée par le pays que lui donne le registre des places (relevé le 17/11/2026) ; les obligations
d'État, par leur émetteur. Une place absente du tableau tombe en « Autre zone » : jamais devinée.
Classement Floorlight, dit comme tel à l'écran (ADR-090).
"""

from enum import StrEnum

from app.domain.instrument import AssetClass


class GeographicZone(StrEnum):
    NORTH_AMERICA = "NORTH_AMERICA"
    LATIN_AMERICA = "LATIN_AMERICA"
    EUROPE = "EUROPE"
    ASIA_PACIFIC = "ASIA_PACIFIC"
    AFRICA_MIDDLE_EAST = "AFRICA_MIDDLE_EAST"
    GLOBAL = "GLOBAL"
    OTHER = "OTHER"


ZONE_LABELS: dict[GeographicZone, str] = {
    GeographicZone.NORTH_AMERICA: "Amérique du Nord",
    GeographicZone.LATIN_AMERICA: "Amérique latine",
    GeographicZone.EUROPE: "Europe",
    GeographicZone.ASIA_PACIFIC: "Asie-Pacifique",
    GeographicZone.AFRICA_MIDDLE_EAST: "Afrique et Moyen-Orient",
    GeographicZone.GLOBAL: "Mondial (devises, matières premières)",
    GeographicZone.OTHER: "Autre zone",
}

# Pays (ISO 3166) des places du catalogue, par zone
COUNTRY_ZONES: dict[str, GeographicZone] = {
    **dict.fromkeys(("US", "CA"), GeographicZone.NORTH_AMERICA),
    **dict.fromkeys(("BR", "MX"), GeographicZone.LATIN_AMERICA),
    **dict.fromkeys(
        (
            "GB",
            "DE",
            "FR",
            "CH",
            "NL",
            "IT",
            "ES",
            "BE",
            "FI",
            "HU",
            "DK",
            "IE",
            "PT",
            "NO",
            "SE",
            "PL",
            "AT",
            "TR",
        ),
        GeographicZone.EUROPE,
    ),
    **dict.fromkeys(
        ("IN", "HK", "JP", "KR", "TW", "ID", "MY", "NZ", "PH", "SG", "CN", "AU"),
        GeographicZone.ASIA_PACIFIC,
    ),
    **dict.fromkeys(("TN", "ZA", "SA", "MA", "EG", "AE"), GeographicZone.AFRICA_MIDDLE_EAST),
}

# Les places du catalogue et leur pays, d'après le registre des places (EXT-24) ; les marchés de
# gré à gré des obligations d'État, d'après leur émetteur
MARKET_COUNTRIES: dict[str, str] = {
    "NYSE": "US",
    "NASDAQ": "US",
    "CBOE_BZX": "US",
    "BONDS_US": "US",
    "NSE": "IN",
    "LSE": "GB",
    "HKEX": "HK",
    "BVMT": "TN",
    "BONDS_TND": "TN",
    "XETRA": "DE",
    "EURONEXT_PARIS": "FR",
    "TSE": "JP",
    "SIX": "CH",
    "EURONEXT_AMSTERDAM": "NL",
    "BORSA_ITALIANA": "IT",
    "BME": "ES",
    "EURONEXT_BRUSSELS": "BE",
    "SAO_PAULO": "BR",
    "NASDAQ_HELSINKI": "FI",
    "KRX": "KR",
    "TWSE": "TW",
    "XBUD": "HU",
    "XCSE": "DK",
    "XDUB": "IE",
    "XIDX": "ID",
    "XIST": "TR",
    "XJSE": "ZA",
    "XKLS": "MY",
    "XLIS": "PT",
    "XMEX": "MX",
    "XNZE": "NZ",
    "XOSL": "NO",
    "XPHS": "PH",
    "XSAU": "SA",
    "XSES": "SG",
    "XSHE": "CN",
    "XSHG": "CN",
    "XSTO": "SE",
    "XTSE": "CA",
    "XWAR": "PL",
    "XWBO": "AT",
}
# Les obligations en euros : plusieurs États émetteurs, tous dans la même zone
EUROPEAN_BOND_MARKETS = frozenset({"BONDS_EUR"})
# Ce qui n'a pas de pays : une paire de devises, une matière première
GLOBAL_CLASSES = frozenset({AssetClass.FOREX, AssetClass.COMMODITY})


def zone_of(asset_class: AssetClass, market_code: str) -> GeographicZone:
    """La zone d'une position : sa classe d'abord, puis le pays de sa place."""
    if asset_class in GLOBAL_CLASSES:
        return GeographicZone.GLOBAL
    if market_code in EUROPEAN_BOND_MARKETS:
        return GeographicZone.EUROPE
    country = MARKET_COUNTRIES.get(market_code)
    return (
        GeographicZone.OTHER
        if country is None
        else COUNTRY_ZONES.get(country, GeographicZone.OTHER)
    )

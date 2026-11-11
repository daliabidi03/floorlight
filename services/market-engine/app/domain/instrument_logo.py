"""La petite image de chaque instrument (EXT-65, ADR-055) : règles pures.

- **Action** : le logo de la société, d'après son élément Wikidata (« petit logo ou icône » P8972,
  sinon « logo » P154), fichier sur Wikimedia Commons ;
- **Paire de devises** : le drapeau du pays de la devise de base (l'Union européenne pour l'euro) ;
- **Indice** : le drapeau du pays de sa place de cotation ;
- **Obligation** : le drapeau du pays émetteur ;
- **Matière première** : l'image de son élément Wikidata (P18 : l'or, le blé, le pétrole…).

Sans image possible : rien ici, l'écran montre un monogramme (les initiales de l'instrument).
"""

from dataclasses import dataclass
from enum import StrEnum

from app.domain.instrument import AssetClass, Instrument


class LogoKind(StrEnum):
    COMPANY_LOGO = "COMPANY_LOGO"
    FLAG = "FLAG"
    COMMODITY = "COMMODITY"


# Pays de chaque devise de base du catalogue (code ISO 3166-1) ; « EU » : l'Union européenne
CURRENCY_COUNTRIES = {
    "AED": "AE",
    "AUD": "AU",
    "CAD": "CA",
    "CHF": "CH",
    "CNY": "CN",
    "DZD": "DZ",
    "EUR": "EU",
    "GBP": "GB",
    "JPY": "JP",
    "LYD": "LY",
    "MAD": "MA",
    "NZD": "NZ",
    "SAR": "SA",
    "TND": "TN",
    "USD": "US",
}

# Élément Wikidata de chaque matière première (vérifiés le 10/11/2026 : libellé et image P18)
COMMODITY_ITEMS = {
    "ALI": "Q663",  # aluminium
    "BZ": "Q22656",  # pétrole
    "CL": "Q22656",
    "CC": "Q208008",  # fève de cacao
    "CT": "Q11457",  # coton
    "GC": "Q897",  # or
    "HG": "Q753",  # cuivre
    "HO": "Q912452",  # fioul domestique
    "HRC": "Q11427",  # acier
    "KC": "Q8486",  # café
    "KE": "Q15645384",  # blé
    "NG": "Q40858",  # gaz naturel
    "OJ": "Q219059",  # jus d'orange
    "PA": "Q1089",  # palladium
    "PL": "Q880",  # platine
    "RB": "Q39558",  # essence
    "SB": "Q11002",  # sucre
    "SI": "Q1090",  # argent
    "ZC": "Q11575",  # maïs
    "ZL": "Q926892",  # huile de soja
    "ZM": "Q364900",  # tourteau de soja
    "ZO": "Q12104",  # avoine
    "ZR": "Q5090",  # riz
    "ZS": "Q11006",  # soja
    "ZW": "Q15645384",  # blé
}


@dataclass(frozen=True, slots=True)
class LogoTarget:
    """Ce qu'il faut chercher pour un instrument : un élément Wikidata ou un pays."""

    symbol: str
    kind: LogoKind
    wikidata_item: str | None = None
    country_code: str | None = None


def logo_target(instrument: Instrument, market_country: str | None) -> LogoTarget | None:
    """L'image à chercher pour cet instrument ; None : monogramme à l'écran."""
    attributes = instrument.attributes
    symbol = instrument.symbol
    match instrument.asset_class:
        case AssetClass.EQUITY:
            item = attributes.get("wikidataItem")
            return (
                LogoTarget(symbol, LogoKind.COMPANY_LOGO, wikidata_item=str(item)) if item else None
            )
        case AssetClass.FOREX:
            country = CURRENCY_COUNTRIES.get(str(attributes.get("baseCurrency", "")))
            return LogoTarget(symbol, LogoKind.FLAG, country_code=country) if country else None
        case AssetClass.INDEX:
            if market_country is None:
                return None
            return LogoTarget(symbol, LogoKind.FLAG, country_code=market_country)
        case AssetClass.BOND:
            issuer = attributes.get("issuerCountry")
            return LogoTarget(symbol, LogoKind.FLAG, country_code=str(issuer)) if issuer else None
        case AssetClass.COMMODITY:
            item = COMMODITY_ITEMS.get(symbol)
            return LogoTarget(symbol, LogoKind.COMMODITY, wikidata_item=item) if item else None

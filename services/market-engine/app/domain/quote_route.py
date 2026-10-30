"""D'où viennent les cotations réelles de chaque instrument (mode Réel différé, ADR-010).

Chaque instrument coté par un fournisseur gratuit a sa route : le fournisseur, son symbole chez
lui, et le délai que ce fournisseur publie pour la place (0 = temps réel ; inconnu = None). Un
instrument sans route reste simulé, et le dit.
"""

from dataclasses import dataclass
from enum import StrEnum


class QuoteProvider(StrEnum):
    YAHOO_FINANCE = "YAHOO_FINANCE"
    BCT = "BCT"
    # Prix des obligations calculés sur la dernière courbe de taux officielle (étape 3)
    OFFICIAL_CURVE = "OFFICIAL_CURVE"


PROVIDER_NAMES = {
    QuoteProvider.YAHOO_FINANCE: "Yahoo Finance",
    QuoteProvider.BCT: "Banque centrale de Tunisie",
    QuoteProvider.OFFICIAL_CURVE: "Courbes de taux officielles",
}


@dataclass(frozen=True, slots=True)
class QuoteRoute:
    provider: QuoteProvider
    ticker: str
    delay_minutes: int | None = None


# Délai publié par Yahoo Finance pour chaque place (page d'aide « Exchanges and data providers on
# Yahoo Finance », relevée le 28/10/2026). Le NYSE et les indices STOXX n'y figurent pas : délai
# inconnu, l'écran le dit et affiche l'heure de la cotation.
YAHOO_DELAY_MINUTES: dict[str, int] = {
    "NASDAQ": 0,
    "EURONEXT_PARIS": 15,
    "EURONEXT_AMSTERDAM": 15,
    "XETRA": 15,
    "SIX": 30,
    "TSE": 20,
    "HKEX": 15,
    "TWSE": 20,
    "KRX": 20,
    "NSE": 0,
    "SAO_PAULO": 15,
    "CME_GLOBEX": 30,
    "CBOT_GRAINS": 10,
    "ICE_US_COFFEE": 30,
    "ICE_US_SUGAR": 30,
    "FOREX": 0,
    # Places de l'étape D (ADR-016 D5) ; Cboe BZX ne figure pas sur la page de Yahoo
    "LSE": 20,
    "BORSA_ITALIANA": 20,
    "BME": 15,
    "EURONEXT_BRUSSELS": 15,
    "NASDAQ_HELSINKI": 0,
    "ICE_US_COCOA": 30,
    "ICE_US_COTTON": 30,
    "ICE_US_OJ": 30,
}

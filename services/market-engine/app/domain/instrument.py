"""Instruments et places de cotation (TRD-01, OBJ-02) : règles pures, sans base ni réseau."""

import re
from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from enum import StrEnum

from app.domain.quote_route import QuoteRoute
from app.domain.sector_taxonomy import Sector
from app.domain.trading_session import WeeklySchedule

# Symbole interne : majuscules, chiffres et tirets (ex. KO, EURUSD, UST-2035). Il sert dans les
# URL et dans les canaux Redis et WebSocket : aucun autre caractère n'est accepté.
SYMBOL_PATTERN = re.compile(r"^[A-Z0-9][A-Z0-9-]{0,19}$")


class AssetClass(StrEnum):
    """Les 4 classes d'actifs négociables du sujet (OBJ-02), et les indices de référence.

    Un indice (S&P 500, Euro Stoxx 50, TUNINDEX) se suit comme un instrument (cotation, graphique,
    fiche) mais ne se négocie pas : il sert de point de comparaison (UI-05, Phase 4).
    """

    EQUITY = "EQUITY"
    BOND = "BOND"
    COMMODITY = "COMMODITY"
    FOREX = "FOREX"
    INDEX = "INDEX"


def is_valid_symbol(symbol: str) -> bool:
    return SYMBOL_PATTERN.fullmatch(symbol) is not None


@dataclass(frozen=True, slots=True)
class Location:
    """Ville d'une place de cotation et ses coordonnées (degrés décimaux, Natural Earth)."""

    city: str
    latitude: float
    longitude: float


@dataclass(frozen=True, slots=True)
class Market:
    """Place de cotation : nom, fuseau, horaires de séance et calendrier.

    `calendar_source` : d'où viennent les jours fériés (None : aucun calendrier connu, comme sur
    le Forex) ; `calendar_until` : dernier jour couvert par ce calendrier ; `schedule_note` :
    simplification des horaires à signaler (ex. horaires d'hiver seulement) ; `location` : sa
    ville sur la carte des places (EXT-11), absente pour un marché de gré à gré sans lieu unique ;
    `reference_symbol` : l'instrument dont la variation du jour représente la place.
    """

    code: str
    name: str
    schedule: WeeklySchedule
    calendar_source: str | None = None
    calendar_until: date | None = None
    schedule_note: str | None = None
    location: Location | None = None
    reference_symbol: str | None = None


@dataclass(frozen=True, slots=True)
class Instrument:
    """Actif négociable dans le simulateur.

    `attributes` regroupe ce qui dépend de la classe d'actif : coupon et échéance d'une
    obligation, devises d'une paire, unité d'une matière première…
    """

    symbol: str
    name: str
    asset_class: AssetClass
    market_code: str
    currency: str
    tick_size: Decimal
    lot_size: Decimal
    description: str
    is_active: bool = True
    attributes: Mapping[str, object] = field(default_factory=dict)
    # Fournisseur de ses cotations réelles (mode Réel différé) ; aucun : toujours simulé
    quote_route: QuoteRoute | None = None
    # Secteur commun d'une action (ADR-016 D3) ; aucun pour les autres classes
    sector: Sector | None = None
    # Instrument du catalogue d'origine, montré dans le bandeau des cotations (ADR-016)
    is_featured: bool = False

    @property
    def is_tradable(self) -> bool:
        """Faux pour un indice : on le suit, on ne l'achète pas."""
        return self.asset_class is not AssetClass.INDEX

    def __post_init__(self) -> None:
        if not is_valid_symbol(self.symbol):
            raise ValueError(f"symbole invalide : {self.symbol!r}")
        if self.tick_size <= 0:
            raise ValueError("le pas de cotation doit être strictement positif")
        if self.lot_size <= 0:
            raise ValueError("la quotité doit être strictement positive")


def matches_query(instrument: Instrument, query: str) -> bool:
    """Recherche simple, sans accents ni casse : symbole ou nom contenant le texte saisi."""
    needle = _normalize(query)
    return needle in _normalize(instrument.symbol) or needle in _normalize(instrument.name)


def _normalize(text: str) -> str:
    replacements = str.maketrans("àâäéèêëîïôöùûüç", "aaaeeeeiioouuuc")
    return text.casefold().translate(replacements).strip()

"""Un scénario de marché et ses bornes (FOR-05, ADM-10 ; ADR-025 D2, D3, D5).

Les actifs sont génériques (« Panier d'actions », « Or »…) et partent tous de 100 : leurs cours
sont fictifs, et l'écran le dit. Les bornes sont vérifiées ici, une seule fois, pour les scénarios
livrés comme pour ceux qu'écrit un formateur : une valeur hors bornes lève `ValueError` avec une
explication en français.
"""

import re
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from enum import StrEnum

from app.domain.instrument import AssetClass

STARTING_PRICE = Decimal(100)
# Devise des montants d'un scénario : le capital, les valeurs et les frais (ADR-025 D2)
SCENARIO_CURRENCY = "USD"
MIN_SESSIONS = 10
MAX_SESSIONS = 60
MAX_PHASE_SESSIONS = 30
MIN_PHASES = 1
MAX_PHASES = 6
MIN_MOVE = -0.9
MAX_MOVE = 3.0
MAX_VOLATILITY = 2.0
MIN_LIQUIDITY_FACTOR = 1.0
MAX_LIQUIDITY_FACTOR = 20.0
MIN_CAPITAL = Decimal(1_000)
MAX_CAPITAL = Decimal(10_000_000)
CODE_PATTERN = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
MAX_CODE_LENGTH = 40
MAX_TITLE_LENGTH = 80
MAX_TEXT_LENGTH = 1_000


class ObjectiveKind(StrEnum):
    MIN_FINAL_RETURN = "MIN_FINAL_RETURN"  # finir avec un rendement d'au moins X
    MAX_DRAWDOWN = "MAX_DRAWDOWN"  # ne jamais perdre plus de X depuis le plus haut
    BEAT_REFERENCE = "BEAT_REFERENCE"  # faire mieux que l'investisseur passif


@dataclass(frozen=True, slots=True)
class Objective:
    """`threshold` : rendement minimal (-0,05 = -5 %) ou drawdown maximal (0,10 = 10 %) ; aucun
    pour « faire mieux que l'investisseur passif »."""

    kind: ObjectiveKind
    threshold: float | None = None

    def __post_init__(self) -> None:
        if self.kind is ObjectiveKind.BEAT_REFERENCE:
            if self.threshold is not None:
                raise ValueError("Faire mieux que l'investisseur passif n'a pas de seuil")
            return
        if self.threshold is None:
            raise ValueError("Cet objectif a un seuil")
        if self.kind is ObjectiveKind.MIN_FINAL_RETURN and not -0.5 <= self.threshold <= 0.5:
            raise ValueError("Rendement à atteindre : entre -50 % et +50 %")
        if self.kind is ObjectiveKind.MAX_DRAWDOWN and not 0.01 <= self.threshold <= 0.5:
            raise ValueError("Perte maximale depuis le plus haut : entre 1 % et 50 %")


@dataclass(frozen=True, slots=True)
class ScenarioAsset:
    code: str
    name: str
    asset_class: AssetClass


# Les quatre actifs génériques des scénarios livrés, un par classe d'actif négociable
EQUITIES = ScenarioAsset("ACTIONS", "Panier d'actions", AssetClass.EQUITY)
BONDS = ScenarioAsset("OBLIGATIONS", "Obligation d'État à 10 ans", AssetClass.BOND)
GOLD = ScenarioAsset("OR", "Or", AssetClass.COMMODITY)
EURO = ScenarioAsset("EURUSD", "Euro contre dollar", AssetClass.FOREX)
STANDARD_ASSETS = (EQUITIES, BONDS, GOLD, EURO)


@dataclass(frozen=True, slots=True)
class AssetMove:
    """Ce que fait un actif pendant une phase : mouvement total (0,10 = +10 %) et volatilité
    annualisée (0,20 = 20 %)."""

    total_return: float
    volatility: float

    def __post_init__(self) -> None:
        if not MIN_MOVE <= self.total_return <= MAX_MOVE:
            raise ValueError("Mouvement d'une phase : entre -90 % et +300 %")
        if not 0 <= self.volatility <= MAX_VOLATILITY:
            raise ValueError("Volatilité : entre 0 % et 200 %")


@dataclass(frozen=True, slots=True)
class Phase:
    """Une phase : ses séances, son titre, la nouvelle qui l'annonce, le mouvement de chaque actif,
    et la liquidité du marché (1 : normale ; 8 : fourchette et impact multipliés par 8, volume
    divisé par 8)."""

    sessions: int
    title: str
    headline: str
    moves: dict[str, AssetMove]
    liquidity_factor: float = 1.0
    # Pourquoi les prix bougent ainsi (EXT-82) : le mécanisme, en une phrase ; vide s'il manque
    why: str = ""

    def __post_init__(self) -> None:
        if not 1 <= self.sessions <= MAX_PHASE_SESSIONS:
            raise ValueError(f"Une phase dure de 1 à {MAX_PHASE_SESSIONS} séances")
        if not self.title.strip() or not self.headline.strip():
            raise ValueError("Une phase a un titre et une nouvelle")
        if not MIN_LIQUIDITY_FACTOR <= self.liquidity_factor <= MAX_LIQUIDITY_FACTOR:
            raise ValueError("Facteur de liquidité : entre 1 (normal) et 20")
        if len(self.why) > MAX_TEXT_LENGTH:
            raise ValueError(f"Le « pourquoi » d'une phase tient en {MAX_TEXT_LENGTH} caractères")


@dataclass(frozen=True, slots=True)
class HistoricalReplay:
    """Une crise réelle (EXT-01, ADR-040 D7) : `first_day` est la base 100, puis une séance jouée
    par séance réelle jusqu'à `last_day`. `symbols` : l'instrument du catalogue de chaque actif."""

    first_day: date
    last_day: date
    symbols: dict[str, str]

    def __post_init__(self) -> None:
        if self.first_day >= self.last_day:
            raise ValueError("Une crise rejouée commence avant de finir")


@dataclass(frozen=True, slots=True)
class Scenario:
    code: str
    title: str
    summary: str
    context: str
    inspiration: str
    lesson: str
    capital: Decimal
    assets: tuple[ScenarioAsset, ...]
    # Part du capital investie au départ dans chaque actif ; le reste en liquidités
    allocation: dict[str, float]
    phases: tuple[Phase, ...]
    objective: Objective
    # Sans elle, les cours sont générés ; avec elle, ce sont ceux qui ont réellement eu lieu
    history: HistoricalReplay | None = None

    def __post_init__(self) -> None:
        if not CODE_PATTERN.fullmatch(self.code) or len(self.code) > MAX_CODE_LENGTH:
            raise ValueError(
                "Code : lettres minuscules, chiffres et tirets, "
                f"{MAX_CODE_LENGTH} caractères au plus"
            )
        texts = (self.title, self.summary, self.context, self.inspiration, self.lesson)
        if any(not text.strip() for text in texts):
            raise ValueError("Titre, résumé, contexte, inspiration et leçon sont à écrire")
        if len(self.title) > MAX_TITLE_LENGTH or any(len(text) > MAX_TEXT_LENGTH for text in texts):
            raise ValueError(
                f"Titre de {MAX_TITLE_LENGTH} caractères au plus, textes de {MAX_TEXT_LENGTH}"
            )
        if not MIN_CAPITAL <= self.capital <= MAX_CAPITAL:
            raise ValueError("Capital de départ : de 1 000 à 10 000 000")
        codes = {asset.code for asset in self.assets}
        if len(codes) != len(self.assets) or not self.assets:
            raise ValueError("Des actifs, chacun avec un code différent")
        if not MIN_PHASES <= len(self.phases) <= MAX_PHASES:
            raise ValueError(f"De {MIN_PHASES} à {MAX_PHASES} phases")
        if not MIN_SESSIONS <= self.session_count <= MAX_SESSIONS:
            raise ValueError(f"Durée totale : de {MIN_SESSIONS} à {MAX_SESSIONS} séances")
        for phase in self.phases:
            if set(phase.moves) != codes:
                raise ValueError(f"La phase « {phase.title} » donne le mouvement de chaque actif")
        if self.history is not None and set(self.history.symbols) != codes:
            raise ValueError("Une crise rejouée donne l'instrument de chaque actif")
        if set(self.allocation) - codes:
            raise ValueError("La répartition de départ ne porte que sur les actifs du scénario")
        if any(weight < 0 for weight in self.allocation.values()):
            raise ValueError("Une part de la répartition est positive ou nulle")
        if sum(self.allocation.values()) > 1 + 1e-9:
            raise ValueError("La répartition de départ ne dépasse pas 100 % du capital")

    @property
    def session_count(self) -> int:
        return sum(phase.sessions for phase in self.phases)

    @property
    def worst_move(self) -> tuple[ScenarioAsset, float] | None:
        """Le choc : l'actif qui perd le plus en une phase, et son mouvement. Vide si aucun actif ne
        baisse, ou pour une crise réelle : ses cours sont ceux de l'histoire."""
        if self.history is not None:
            return None
        moves = [
            (asset, phase.moves[asset.code].total_return)
            for phase in self.phases
            for asset in self.assets
        ]
        asset, move = min(moves, key=lambda pair: pair[1])
        return (asset, move) if move < 0 else None

    def phase_of(self, session: int) -> int:
        """La phase de la séance `session` (1 = première séance jouée)."""
        if not 1 <= session <= self.session_count:
            raise ValueError("séance hors du scénario")
        first = 1
        for index, phase in enumerate(self.phases):
            if session < first + phase.sessions:
                return index
            first += phase.sessions
        raise ValueError("séance hors du scénario")

    def first_session_of(self, phase_index: int) -> int:
        return 1 + sum(phase.sessions for phase in self.phases[:phase_index])

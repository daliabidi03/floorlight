"""Paramètres du modèle d'exécution, par classe d'actif (réglables par l'administrateur)."""

from dataclasses import dataclass
from decimal import Decimal
from enum import StrEnum

# Version des règles de calcul : enregistrée avec chaque exécution (ADR-002 D7)
MODEL_VERSION = "1.0.0"

BASIS_POINTS_PER_UNIT = Decimal(10_000)
TRADING_DAYS_PER_YEAR = 252
# Impact de marché plafonné : au-delà, un ordre est irréaliste pour un simulateur pédagogique
MAX_MARKET_IMPACT = Decimal("0.05")


class AssetClass(StrEnum):
    EQUITY = "EQUITY"
    BOND = "BOND"
    COMMODITY = "COMMODITY"
    FOREX = "FOREX"


@dataclass(frozen=True, slots=True)
class ExecutionParameters:
    """Coûts d'une classe d'actif.

    - `spread_bps` : fourchette complète acheteur / vendeur, en points de base du prix ;
    - `commission_bps` : frais de courtage, en points de base du montant échangé ;
    - `impact_coefficient` : coefficient k de l'impact de marché (racine carrée de la taille) ;
    - `max_participation` : part du volume quotidien moyen exécutable en un passage ;
    - `default_annual_volatility`, `default_daily_volume` : valeurs prises quand l'instrument
      n'a pas les siennes (devises, obligations sans volume publié).
    """

    spread_bps: Decimal
    commission_bps: Decimal
    impact_coefficient: Decimal
    max_participation: Decimal
    default_annual_volatility: Decimal
    default_daily_volume: Decimal

    def __post_init__(self) -> None:
        if self.spread_bps < 0 or self.commission_bps < 0 or self.impact_coefficient < 0:
            raise ValueError("fourchette, frais et coefficient d'impact positifs ou nuls")
        if not Decimal(0) < self.max_participation <= Decimal(1):
            raise ValueError("la participation au volume est comprise entre 0 (exclu) et 1")
        if self.default_annual_volatility < 0 or self.default_daily_volume <= 0:
            raise ValueError("volatilité positive ou nulle, volume quotidien strictement positif")


# Ordres de grandeur pédagogiques (docs/formules.md, F-TRD-04 à F-TRD-07)
DEFAULT_PARAMETERS: dict[AssetClass, ExecutionParameters] = {
    AssetClass.EQUITY: ExecutionParameters(
        spread_bps=Decimal(5),
        commission_bps=Decimal(10),
        impact_coefficient=Decimal("0.5"),
        max_participation=Decimal("0.05"),
        default_annual_volatility=Decimal("0.25"),
        default_daily_volume=Decimal(1_000_000),
    ),
    AssetClass.BOND: ExecutionParameters(
        spread_bps=Decimal(4),
        commission_bps=Decimal(5),
        impact_coefficient=Decimal("0.5"),
        max_participation=Decimal("0.05"),
        default_annual_volatility=Decimal("0.06"),
        default_daily_volume=Decimal(100_000),
    ),
    AssetClass.COMMODITY: ExecutionParameters(
        spread_bps=Decimal(5),
        commission_bps=Decimal(5),
        impact_coefficient=Decimal("0.5"),
        max_participation=Decimal("0.05"),
        default_annual_volatility=Decimal("0.25"),
        default_daily_volume=Decimal(200_000),
    ),
    AssetClass.FOREX: ExecutionParameters(
        spread_bps=Decimal(2),
        commission_bps=Decimal(0),
        impact_coefficient=Decimal("0.3"),
        max_participation=Decimal("0.05"),
        default_annual_volatility=Decimal("0.08"),
        default_daily_volume=Decimal(1_000_000_000),
    ),
}

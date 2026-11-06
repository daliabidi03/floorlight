"""Les contrats de référence : l'échantillon de freMTPL2 (ADR-038 D2), en lecture seule."""

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import pandas as pd

DATA_FILE = Path(__file__).resolve().parents[1] / "data" / "fremtpl2-sample.csv.gz"
SOURCE_NAME = "freMTPL2, C. Dutang et A. Charpentier, CASdatasets (2018), copie OpenML"
SOURCE_URL = "https://www.openml.org/d/41214"
SOURCE_LICENCE = "CC0 selon OpenML ; paquet d'origine sous GPL (2 ou plus)"
RETRIEVED_ON = "2026-10-31"
CURRENCY = "EUR"
FULL_POLICY_COUNT = 678_013
TREATMENTS = (
    "100 000 contrats tirés au hasard parmi 678 013, graine fixée.",
    "Exposition plafonnée à 1 an.",
    "Au plus 4 sinistres par contrat.",
    "Montant annuel d'un contrat plafonné à 200 000 EUR.",
    "Un sinistre déclaré sans aucun montant n'est pas compté.",
)


@dataclass(frozen=True)
class PortfolioSummary:
    policy_count: int
    exposure_years: float
    claim_count: int
    claim_amount: float
    claim_frequency: float
    mean_claim_cost: float
    pure_premium: float
    # L'écart-type du coût d'un sinistre, en part de sa moyenne
    cost_variation: float


@lru_cache(maxsize=1)
def load_policies() -> pd.DataFrame:
    return pd.read_csv(DATA_FILE)


def summary_of(policies: pd.DataFrame) -> PortfolioSummary:
    """F-ACT-01 : fréquence = sinistres / exposition ; coût moyen = charge / sinistres."""
    exposure = float(policies["exposure"].sum())
    claims = int(policies["claim_count"].sum())
    amount = float(policies["claim_amount"].sum())
    claimed = policies[policies["claim_count"] > 0]
    costs = claimed["claim_amount"] / claimed["claim_count"]
    return PortfolioSummary(
        policy_count=len(policies),
        exposure_years=exposure,
        claim_count=claims,
        claim_amount=amount,
        claim_frequency=claims / exposure,
        mean_claim_cost=amount / claims,
        pure_premium=amount / exposure,
        cost_variation=float(costs.std(ddof=0) / costs.mean()),
    )

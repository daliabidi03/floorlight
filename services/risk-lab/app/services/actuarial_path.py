"""Le parcours guidé de l'actuariat (EXT-142) : données → modèle → prime → marges → provisions →
ruine, chaque étape avec sa formule, son chiffre, le pourquoi du choix et sa source.

Tout est calculé ici, sur les vraies données du module : le portefeuille freMTPL2 traité
(ADR-038 D2), le triangle RAA publié, et une simulation de ruine à graine fixe. Les chargements
(20 % de frais, 5 % de marge) et le capital sont des hypothèses de l'exemple, dites comme telles.
"""

from dataclasses import dataclass
from decimal import Decimal
from functools import lru_cache

from app.domain.pricing import commercial_premium, to_money
from app.domain.reserving import chain_ladder
from app.domain.ruin import RuinAssumptions, ruin_result, simulate_claims
from app.ml.reserving import TriangleCode, load_triangle
from app.services.insurance_data import (
    SOURCE_LICENCE,
    SOURCE_NAME,
    SOURCE_URL,
    load_policies,
    summary_of,
)

NARROW_NO_BREAK_SPACE = chr(0x202F)
PERCENT = 100
# Hypothèses de l'exemple, montrées comme telles
EXPENSE_LOADING = Decimal("0.20")
PROFIT_LOADING = Decimal("0.05")
EXAMPLE_CONTRACTS = 1_000
EXAMPLE_CAPITAL_EUR = 50_000.0
EXAMPLE_YEARS = 5
EXAMPLE_SIMULATIONS = 2_000
EXAMPLE_SEED = 20261117


@dataclass(frozen=True)
class ActuarialStep:
    title: str
    formula: str
    example: str
    explanation: str
    source: str


def _number(value: float, digits: int = 0) -> str:
    return f"{value:,.{digits}f}".replace(",", NARROW_NO_BREAK_SPACE).replace(".", ",")


def _euros(value: float, digits: int = 0) -> str:
    return f"{_number(value, digits)}{NARROW_NO_BREAK_SPACE}EUR"


def _rate(value: float, digits: int = 1) -> str:
    return f"{_number(value * PERCENT, digits)}{NARROW_NO_BREAK_SPACE}%"


@lru_cache(maxsize=1)
def actuarial_path() -> tuple[ActuarialStep, ...]:
    """Les six étapes, calculées une fois : les données et la graine ne changent pas."""
    summary = summary_of(load_policies())
    pure = to_money(summary.pure_premium)
    commercial = commercial_premium(pure, EXPENSE_LOADING, PROFIT_LOADING)
    expenses = to_money(commercial * EXPENSE_LOADING)
    margin = commercial - pure - expenses
    triangle = load_triangle(TriangleCode.RAA)
    reserves = chain_ladder(triangle.values)
    assumptions = RuinAssumptions(
        contracts=EXAMPLE_CONTRACTS,
        frequency=summary.claim_frequency,
        mean_cost=summary.mean_claim_cost,
        cost_variation=summary.cost_variation,
        deductible=0.0,
        limit=None,
        premium=float(commercial),
        expense_loading=float(EXPENSE_LOADING),
        capital=EXAMPLE_CAPITAL_EUR,
        years=EXAMPLE_YEARS,
        simulations=EXAMPLE_SIMULATIONS,
    )
    ruin = ruin_result(assumptions, simulate_claims(assumptions, EXAMPLE_SEED))
    return (
        ActuarialStep(
            "Les données",
            "exposition = années de couverture ; sinistres = nombre et montant",
            f"{_number(summary.policy_count)} contrats, {_number(summary.exposure_years)} années "
            f"d'exposition, {_number(summary.claim_count)} sinistres",
            "Un vrai portefeuille d'assureur automobile, public : on ne tarifie pas sur des "
            "données inventées. Défauts connus traités et écrits (ADR-038).",
            f"{SOURCE_NAME} ({SOURCE_URL}) ; {SOURCE_LICENCE}",
        ),
        ActuarialStep(
            "Le modèle",
            "prime pure = fréquence x coût moyen",
            f"{_rate(summary.claim_frequency, 2)} x {_euros(summary.mean_claim_cost)} = "
            f"{_euros(float(pure), 2)}",
            "La prime pure est le coût moyen attendu d'un contrat. Le GLM (Poisson pour la "
            "fréquence, Gamma pour le coût) l'affine contrat par contrat ; presque tout le gain "
            "vient de la fréquence.",
            "F-ACT-01 et F-ACT-02 ; M. Denuit et al., Actuarial Modelling of Claim Counts, 2007",
        ),
        ActuarialStep(
            "La prime",
            "prime commerciale = prime pure / (1 - frais - marge)",
            f"{_euros(float(pure), 2)} / (1 - 20 % - 5 %) = {_euros(float(commercial), 2)}",
            "Les chargements sont des parts du tarif, pas de la prime pure : c'est le prix payé "
            "qui doit couvrir frais et marge. 20 % et 5 % sont des hypothèses de l'exemple.",
            "F-ACT-04",
        ),
        ActuarialStep(
            "Les marges",
            "marge = prime commerciale - prime pure - frais ; S/P = sinistres / primes",
            f"{_euros(float(commercial), 2)} - {_euros(float(pure), 2)} - "
            f"{_euros(float(expenses), 2)} = {_euros(float(margin), 2)} ; S/P attendu "
            f"{_rate(float(pure / commercial))}",
            "Le ratio sinistres sur primes dit si le tarif tient : sous 1 - chargements, "
            "l'assureur gagne. On le vérifie sur des contrats que le modèle n'a jamais vus.",
            "F-ACT-08",
        ),
        ActuarialStep(
            "Les provisions",
            "charge finale = dernier montant x produit des facteurs de développement",
            f"triangle RAA : provision Chain-Ladder de {_number(reserves.total_reserve)}",
            "Les sinistres d'une année se paient pendant des années : la provision met de côté "
            "ce qui reste à payer. Chain-Ladder redonne le chiffre publié par T. Mack (52 135).",
            "F-ACT-10 ; T. Mack, ASTIN Bulletin, 1993 ; paquet chainladder (MPL-2.0)",
        ),
        ActuarialStep(
            "La ruine",
            "capital(t) = capital + primes nettes - sinistres ; ruine si capital(t) <= 0",
            f"{_number(EXAMPLE_CONTRACTS)} contrats, capital de {_euros(EXAMPLE_CAPITAL_EUR)}, "
            f"{EXAMPLE_YEARS} ans : ruine dans {_rate(ruin.ruin_probability)} des "
            f"{_number(EXAMPLE_SIMULATIONS)} simulations",
            "Même un tarif juste peut ruiner un assureur trop petit : le hasard des sinistres. La "
            "simulation dit avec quelle probabilité le capital ne suffit pas.",
            "F-ACT-13 à F-ACT-15 ; loi de Poisson, coûts lognormaux, intervalle de Wilson",
        ),
    )

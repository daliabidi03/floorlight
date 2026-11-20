"""Les hypothèses du stress testing, chacune avec sa source (EXT-17, ADR-037 D4).

Les valeurs sont lues dans `StressParameters` : la liste affichée ne peut pas s'écarter du calcul.
Aucune n'est publiée par la BCT : la source dit d'où vient le mécanisme, et `TEAM_VALUE_NOTE` dit
une seule fois que la valeur est un choix de l'équipe, à valider par l'encadrant.
"""

from dataclasses import dataclass
from enum import StrEnum

from app.domain.stress_chain import StressParameters


class AssumptionUnit(StrEnum):
    YEARS = "YEARS"
    SHARE = "SHARE"
    SHARE_PER_POINT = "SHARE_PER_POINT"


@dataclass(frozen=True)
class StressAssumption:
    code: str
    label: str
    value: float
    unit: AssumptionUnit
    source: str


IFSB_23 = "IFSB-23, norme d'adéquation des fonds propres (2021)"
IFSB_GN_4 = "IFSB GN-4, détermination d'alpha (2011)"
IFSB_12 = "IFSB-12, gestion du risque de liquidité (2012)"
TEAM_VALUE_NOTE = "Chaque valeur est choisie par l'équipe : la BCT n'en publie aucune."


def stress_assumptions(parameters: StressParameters | None = None) -> list[StressAssumption]:
    values = parameters or StressParameters()
    return [
        StressAssumption(
            "SECURITIES_DURATION",
            "Duration modifiée des titres",
            values.securities_duration,
            AssumptionUnit.YEARS,
            "Sensibilité d'un titre à taux fixe à une variation de taux",
        ),
        StressAssumption(
            "REPRICING_GAP",
            "Passif refixé en plus de l'actif dans l'année, en part du total actif",
            values.repricing_gap,
            AssumptionUnit.SHARE,
            "Gap de refixation d'une banque conventionnelle",
        ),
        StressAssumption(
            "DISPLACED_COMMERCIAL_RISK",
            "Part d'une hausse de taux reversée aux titulaires de dépôts participatifs",
            values.displaced_commercial_risk,
            AssumptionUnit.SHARE,
            f"Risque commercial déplacé, {IFSB_23}",
        ),
        StressAssumption(
            "ALPHA",
            "Part du risque des dépôts participatifs restée à la banque (alpha)",
            values.alpha,
            AssumptionUnit.SHARE,
            f"Paramètre défini par {IFSB_GN_4}",
        ),
        StressAssumption(
            "DEPOSIT_OUTFLOW",
            "Retraits de dépôts par point de croissance perdu",
            values.deposit_outflow_per_point,
            AssumptionUnit.SHARE_PER_POINT,
            f"Scénario de retraits, {IFSB_12}",
        ),
        StressAssumption(
            "PARTICIPATORY_OUTFLOW",
            "Retraits de dépôts participatifs par point de taux non reversé",
            values.participatory_outflow_per_point,
            AssumptionUnit.SHARE_PER_POINT,
            f"Scénario de retraits, {IFSB_12}",
        ),
        StressAssumption(
            "EQUITY_SHARE_OF_SECURITIES",
            "Part des titres en actions, chez une banque conventionnelle",
            values.equity_share_of_securities,
            AssumptionUnit.SHARE,
            "La BCT ne publie pas ce détail par groupe de banques",
        ),
        StressAssumption(
            "RESIDUAL_VALUE_SHARE",
            "Part de la valeur d'un bien loué exposée à sa baisse (Ijara)",
            values.residual_value_share,
            AssumptionUnit.SHARE,
            f"Risque de valeur résiduelle de l'Ijara, {IFSB_23}",
        ),
        StressAssumption(
            "FIRE_SALE_HAIRCUT",
            "Décote des titres vendus en urgence pour payer des retraits",
            values.fire_sale_haircut,
            AssumptionUnit.SHARE,
            "Une vente forcée se fait sous le prix du marché ; aucune décote n'est publiée pour "
            "les banques tunisiennes (ADR-095 D3)",
        ),
    ]

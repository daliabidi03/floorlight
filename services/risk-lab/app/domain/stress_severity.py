"""Trois niveaux de sévérité par scénario (EXT-135, F-ST-19).

Les superviseurs publient chaque scénario en plusieurs intensités : « baseline », « adverse » et
« severely adverse » à la Réserve fédérale, « baseline » et « adverse » à l'EBA. Ici, chaque
scénario existe en « Faible », « Modéré » et « Sévère » : les mêmes chocs, multipliés par un
facteur. « Modéré » est le scénario tel qu'il est écrit.

Le facteur de chaque niveau, et pourquoi, est dans `SEVERITY_LEVELS` ; l'écran l'affiche avec les
chocs qui en résultent, année par année.
"""

from dataclasses import dataclass
from enum import StrEnum

from app.domain.stress_scenarios import Scenario


class Severity(StrEnum):
    LOW = "LOW"
    MODERATE = "MODERATE"
    SEVERE = "SEVERE"


@dataclass(frozen=True)
class SeverityLevel:
    severity: Severity
    label: str
    factor: float
    # Le parallèle chez les superviseurs, et la raison du facteur
    supervisory_analogue: str
    justification: str


SEVERITY_LEVELS: dict[Severity, SeverityLevel] = {
    Severity.LOW: SeverityLevel(
        Severity.LOW,
        "Faible",
        0.5,
        "Une trajectoire de référence un peu dégradée (« baseline » des superviseurs)",
        "La moitié des chocs : un ralentissement ordinaire, bien en dessous des scénarios "
        "adverses publiés.",
    ),
    Severity.MODERATE: SeverityLevel(
        Severity.MODERATE,
        "Modéré",
        1.0,
        "Entre la référence et le scénario adverse de l'EBA",
        "Le scénario tel qu'il est écrit. Pour la récession : +3 points de chômage au plus, "
        "environ la moitié de l'écart adverse de l'EBA en 2025.",
    ),
    Severity.SEVERE: SeverityLevel(
        Severity.SEVERE,
        "Sévère",
        2.0,
        "Scénario adverse de l'EBA (2025) et sévèrement adverse de la Réserve fédérale (2026)",
        "Le double des chocs. La récession monte alors à +6 points de chômage et perd 12 points "
        "de croissance en trois ans, comme l'adverse de l'EBA 2025 (+6,1 points de chômage en "
        "2027 et -10,9 points de croissance cumulée par rapport à sa référence, zone UE) et le "
        "sévèrement adverse de la Réserve fédérale 2026 (chômage à 10 %).",
    ),
}


def with_severity(scenario: Scenario, severity: Severity) -> Scenario:
    """F-ST-19 : chaque choc, chaque année, multiplié par le facteur du niveau."""
    return scenario.scaled(SEVERITY_LEVELS[severity].factor)

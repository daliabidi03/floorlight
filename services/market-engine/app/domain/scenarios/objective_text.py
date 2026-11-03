"""L'objectif d'un scénario en français simple, rédigé une seule fois, ici (ADR-025 D5)."""

from app.domain.scenarios.definition import Objective, ObjectiveKind

PERCENT = 100
NO_BREAK_SPACE = "\u00a0"


def _percent(fraction: float) -> str:
    """0,05 → « 5 % » ; 0,075 → « 7,5 % » (espace insécable avant le signe, fr-FR)."""
    value = round(abs(fraction) * PERCENT, 1)
    text = f"{value:.0f}" if value == int(value) else f"{value:.1f}".replace(".", ",")
    return f"{text}{NO_BREAK_SPACE}%"


def objective_text(objective: Objective) -> str:
    threshold = objective.threshold or 0.0
    if objective.kind is ObjectiveKind.BEAT_REFERENCE:
        return "Faire mieux que l'investisseur passif, qui garde sa répartition de départ."
    if objective.kind is ObjectiveKind.MAX_DRAWDOWN:
        return f"Ne jamais perdre plus de {_percent(threshold)} depuis le plus haut."
    if threshold < 0:
        return f"Finir avec une perte de {_percent(threshold)} au plus."
    if threshold == 0:
        return "Finir sans perte."
    return f"Finir avec un gain d'au moins {_percent(threshold)}."

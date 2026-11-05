"""La phrase d'explication en français simple (XAI-INT-01 à 04, ADR-028 D6).

Elle nomme les deux variables qui ont le plus poussé la prévision, et dans quel sens.
"""

FEATURE_LABELS = {
    "rendement_1j": "le rendement de la dernière séance",
    "rendement_5j": "le rendement des 5 dernières séances",
    "rendement_20j": "le rendement des 20 dernières séances",
    "volatilite_20j": "la volatilité des 20 dernières séances",
    "rsi_14": "le RSI sur 14 séances",
    "ecart_moyenne_20j": "l'écart à la moyenne des 20 séances",
    "ecart_moyenne_50j": "l'écart à la moyenne des 50 séances",
    "volume_relatif_20j": "le volume par rapport aux 20 dernières séances",
    "sentiment_actif_7j": "le ton des actualités de l'actif sur 7 jours",
    "sentiment_marche_7j": "le ton des actualités du marché sur 7 jours",
}

# En dessous, une contribution ne pousse pas la prévision de façon lisible (0,01 point de %)
NEGLIGIBLE = 1e-4


def _direction(contribution: float) -> str:
    return "vers le haut" if contribution > 0 else "vers le bas"


def explanation_sentence(contributions: dict[str, float]) -> str:
    """« Le rendement des 5 dernières séances tire la prévision vers le bas ; le RSI sur 14
    séances la tire vers le haut. » ; sans variable qui compte, la prévision est la tendance
    moyenne."""
    ranked = sorted(
        (item for item in contributions.items() if abs(item[1]) >= NEGLIGIBLE),
        key=lambda item: abs(item[1]),
        reverse=True,
    )
    if not ranked:
        return "Aucune variable ne déplace la prévision : elle suit la tendance moyenne passée."
    first_name, first = ranked[0]
    sentence = f"{FEATURE_LABELS[first_name].capitalize()} tire la prévision {_direction(first)}"
    if len(ranked) > 1:
        second_name, second = ranked[1]
        verb = "la tire aussi" if (second > 0) == (first > 0) else "la tire"
        sentence += f" ; {FEATURE_LABELS[second_name]} {verb} {_direction(second)}"
    return sentence + "."


def anomaly_sentence(contributions: dict[str, float]) -> str:
    """« Ce qui rend cette séance inhabituelle : … » : les variables qui l'isolent le plus."""
    isolating = sorted(
        (item for item in contributions.items() if item[1] < 0), key=lambda item: item[1]
    )
    if not isolating:
        return "Aucune variable ne ressort seule : c'est leur combinaison qui est inhabituelle."
    names = [FEATURE_LABELS[name] for name, _ in isolating[:2]]
    return f"Ce qui rend cette séance inhabituelle : {', puis '.join(names)}."

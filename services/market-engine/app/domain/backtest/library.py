"""La bibliothèque de stratégies (ANA-04) : cinq modèles classiques, écrits avec les règles du
constructeur sans code, chacun avec ses paramètres modifiables et leurs bornes.

L'achat-conservation est la référence simple (CLAUDE.md §10) : toute comparaison la montre.
"""

from collections.abc import Callable, Mapping
from dataclasses import dataclass

from app.domain.backtest.rules import (
    Comparison,
    Condition,
    Match,
    Operand,
    OperandKind,
    StrategyRules,
)

BUY_AND_HOLD = "buy-and-hold"
MOVING_AVERAGE_CROSSOVER = "moving-average-crossover"
RSI_REVERSAL = "rsi-reversal"
MOMENTUM = "momentum"
MEAN_REVERSION = "mean-reversion"


@dataclass(frozen=True, slots=True)
class TemplateParameter:
    name: str
    label: str
    default: float
    minimum: float
    maximum: float
    step: float
    # Unité affichée : « séances », « points », « écarts-types »
    unit: str


@dataclass(frozen=True, slots=True)
class StrategyTemplate:
    id: str
    name: str
    # L'idée, quand elle marche, quand elle échoue : en langage simple (EXT-32)
    description: str
    works_when: str
    fails_when: str
    parameters: tuple[TemplateParameter, ...]
    rules_of: Callable[[Mapping[str, float]], StrategyRules]

    def resolved(self, values: Mapping[str, float]) -> dict[str, float]:
        """Tous les réglages : un paramètre absent prend sa valeur par défaut."""
        return {item.name: values.get(item.name, item.default) for item in self.parameters}

    def build(self, values: Mapping[str, float]) -> StrategyRules:
        """Les règles pour ces valeurs ; un paramètre absent prend sa valeur par défaut."""
        unknown = set(values) - {parameter.name for parameter in self.parameters}
        if unknown:
            raise ValueError(f"paramètre(s) inconnu(s) : {', '.join(sorted(unknown))}")
        resolved: dict[str, float] = {}
        for parameter in self.parameters:
            value = values.get(parameter.name, parameter.default)
            if not parameter.minimum <= value <= parameter.maximum:
                raise ValueError(
                    f"{parameter.label} : entre {parameter.minimum:g} et {parameter.maximum:g}"
                )
            resolved[parameter.name] = value
        return self.rules_of(resolved)


def _periodic(kind: OperandKind, period: float, width: float | None = None) -> Operand:
    return Operand(kind, period=round(period), width=width)


def _constant(value: float) -> Operand:
    return Operand(OperandKind.CONSTANT, value=value)


PRICE = Operand(OperandKind.PRICE)


def _buy_and_hold(_: Mapping[str, float]) -> StrategyRules:
    return StrategyRules(entry=(), entry_match=Match.ALL, exit=(), exit_match=Match.ANY)


def _moving_average_crossover(values: Mapping[str, float]) -> StrategyRules:
    if values["fast"] >= values["slow"]:
        raise ValueError("la moyenne courte doit compter moins de séances que la longue")
    fast = _periodic(OperandKind.SMA, values["fast"])
    slow = _periodic(OperandKind.SMA, values["slow"])
    return StrategyRules(
        entry=(Condition(fast, Comparison.ABOVE, slow),),
        entry_match=Match.ALL,
        exit=(Condition(fast, Comparison.BELOW, slow),),
        exit_match=Match.ANY,
    )


def _rsi_reversal(values: Mapping[str, float]) -> StrategyRules:
    if values["oversold"] >= values["overbought"]:
        raise ValueError("le seuil de survente doit être sous le seuil de surachat")
    index = _periodic(OperandKind.RSI, values["period"])
    return StrategyRules(
        entry=(Condition(index, Comparison.BELOW, _constant(values["oversold"])),),
        entry_match=Match.ALL,
        exit=(Condition(index, Comparison.ABOVE, _constant(values["overbought"])),),
        exit_match=Match.ANY,
    )


def _momentum(values: Mapping[str, float]) -> StrategyRules:
    change = _periodic(OperandKind.MOMENTUM, values["period"])
    return StrategyRules(
        entry=(Condition(change, Comparison.ABOVE, _constant(0.0)),),
        entry_match=Match.ALL,
        exit=(Condition(change, Comparison.BELOW, _constant(0.0)),),
        exit_match=Match.ANY,
    )


def _mean_reversion(values: Mapping[str, float]) -> StrategyRules:
    period = values["period"]
    lower = _periodic(OperandKind.BOLLINGER_LOWER, period, width=values["width"])
    return StrategyRules(
        entry=(Condition(PRICE, Comparison.BELOW, lower),),
        entry_match=Match.ALL,
        exit=(Condition(PRICE, Comparison.ABOVE, _periodic(OperandKind.SMA, period)),),
        exit_match=Match.ANY,
    )


TEMPLATES: tuple[StrategyTemplate, ...] = (
    StrategyTemplate(
        id=BUY_AND_HOLD,
        name="Achat-conservation",
        description="Acheter le premier jour, garder jusqu'au bout : la référence de toute "
        "comparaison.",
        works_when="Sur un marché qui monte longtemps : elle ne rate aucune hausse et ne paie "
        "qu'un seul aller-retour de frais.",
        fails_when="Dans une baisse longue : elle subit tout le recul sans jamais se protéger.",
        parameters=(),
        rules_of=_buy_and_hold,
    ),
    StrategyTemplate(
        id=MOVING_AVERAGE_CROSSOVER,
        name="Croisement de moyennes mobiles",
        description="Investi tant que la moyenne courte est au-dessus de la longue (tendance "
        "haussière), vendu quand elle repasse dessous.",
        works_when="Quand une tendance s'installe et dure : elle reste investie dans les hausses "
        "et sort des grandes baisses.",
        fails_when="Sur un marché qui oscille sans tendance : les croisements se succèdent, chacun "
        "coûte des frais et achète souvent trop tard.",
        parameters=(
            TemplateParameter("fast", "Moyenne courte", 20, 2, 100, 1, "séances"),
            TemplateParameter("slow", "Moyenne longue", 50, 5, 250, 1, "séances"),
        ),
        rules_of=_moving_average_crossover,
    ),
    StrategyTemplate(
        id=RSI_REVERSAL,
        name="RSI : survente et surachat",
        description="Acheter quand le RSI passe sous le seuil de survente, vendre quand il dépasse "
        "le seuil de surachat.",
        works_when="Sur un marché qui va et vient dans une fourchette : les excès se corrigent et "
        "elle achète bas, revend haut.",
        fails_when="Dans une tendance forte : un actif « survendu » peut continuer de baisser "
        "longtemps, et elle achète trop tôt.",
        parameters=(
            TemplateParameter("period", "Période du RSI", 14, 2, 50, 1, "séances"),
            TemplateParameter("oversold", "Seuil de survente", 30, 5, 50, 1, "points"),
            TemplateParameter("overbought", "Seuil de surachat", 70, 50, 95, 1, "points"),
        ),
        rules_of=_rsi_reversal,
    ),
    StrategyTemplate(
        id=MOMENTUM,
        name="Momentum",
        description="Investi tant que le cours est plus haut qu'il y a N séances, vendu dès qu'il "
        "est plus bas.",
        works_when="Quand ce qui monte continue de monter : sur les tendances longues et "
        "régulières.",
        fails_when="Aux retournements brusques : elle sort après la chute et revient après le "
        "rebond, deux fois en retard.",
        parameters=(TemplateParameter("period", "Recul", 60, 5, 250, 1, "séances"),),
        rules_of=_momentum,
    ),
    StrategyTemplate(
        id=MEAN_REVERSION,
        name="Retour à la moyenne",
        description="Acheter quand le cours tombe sous la bande basse de Bollinger, vendre quand "
        "il remonte au-dessus de sa moyenne.",
        works_when="Sur un marché calme, sans tendance : les écarts à la moyenne se referment "
        "vite.",
        fails_when="Quand une baisse devient une tendance : le cours reste sous la bande et la "
        "position s'enfonce.",
        parameters=(
            TemplateParameter("period", "Période", 20, 5, 100, 1, "séances"),
            TemplateParameter("width", "Largeur des bandes", 2, 1, 3, 0.5, "écarts-types"),
        ),
        rules_of=_mean_reversion,
    ),
)


def find_template(template_id: str) -> StrategyTemplate | None:
    return next((template for template in TEMPLATES if template.id == template_id), None)

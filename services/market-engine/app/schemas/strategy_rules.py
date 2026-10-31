"""Règles d'une stratégie dans l'API (ANA-04) : celles du constructeur sans code, et celles de la
bibliothèque, dans la même forme. Vérifiées par le domaine (`backtest/rules.py`)."""

from decimal import Decimal

from pydantic import Field

from app.domain.backtest.rules import (
    MAX_CONDITIONS,
    Comparison,
    Condition,
    Match,
    Operand,
    OperandKind,
    StrategyRules,
)
from app.schemas.catalogue import CamelModel


class OperandSchema(CamelModel):
    """Le cours, un indicateur (avec sa période, sa largeur pour Bollinger) ou un nombre fixe."""

    kind: OperandKind
    period: int | None = Field(default=None, description="Nombre de séances (2 à 250)")
    width: float | None = Field(
        default=None, allow_inf_nan=False, description="Écarts-types (Bollinger, 0,5 à 4)"
    )
    value: float | None = Field(
        default=None,
        allow_inf_nan=False,
        description="Nombre fixe ; un momentum se compare à une fraction (0.05 = 5 %)",
    )


class ConditionSchema(CamelModel):
    left: OperandSchema
    comparison: Comparison
    right: OperandSchema


class StrategyRulesSchema(CamelModel):
    entry: list[ConditionSchema] = Field(max_length=MAX_CONDITIONS)
    entry_match: Match = Field(description="ALL : toutes les conditions ; ANY : au moins une")
    exit: list[ConditionSchema] = Field(max_length=MAX_CONDITIONS)
    exit_match: Match
    stop_loss: Decimal | None = Field(
        default=None, description="Fraction du prix moyen d'entrée (0.05 = 5 %)"
    )
    take_profit: Decimal | None = Field(default=None, description="Idem, au-dessus du prix")


class RulesCheckResponse(CamelModel):
    """Le constructeur, pendant la saisie : règles valables ou non, et leur description."""

    is_valid: bool
    problem: str | None = Field(description="Ce qui ne va pas, en français, s'il y a un problème")
    rules_text: list[str] = Field(
        description="Les règles en français simple, si elles sont valables"
    )


def to_rules(schema: StrategyRulesSchema) -> StrategyRules:
    """Les règles du domaine ; `ValueError` expliquée si elles ne respectent pas ses bornes."""
    return StrategyRules(
        entry=tuple(_condition(item) for item in schema.entry),
        entry_match=schema.entry_match,
        exit=tuple(_condition(item) for item in schema.exit),
        exit_match=schema.exit_match,
        stop_loss=schema.stop_loss,
        take_profit=schema.take_profit,
    )


def to_rules_schema(rules: StrategyRules) -> StrategyRulesSchema:
    return StrategyRulesSchema(
        entry=[_condition_schema(item) for item in rules.entry],
        entry_match=rules.entry_match,
        exit=[_condition_schema(item) for item in rules.exit],
        exit_match=rules.exit_match,
        stop_loss=rules.stop_loss,
        take_profit=rules.take_profit,
    )


def _condition(schema: ConditionSchema) -> Condition:
    return Condition(_operand(schema.left), schema.comparison, _operand(schema.right))


def _operand(schema: OperandSchema) -> Operand:
    return Operand(schema.kind, period=schema.period, width=schema.width, value=schema.value)


def _condition_schema(condition: Condition) -> ConditionSchema:
    return ConditionSchema(
        left=_operand_schema(condition.left),
        comparison=condition.comparison,
        right=_operand_schema(condition.right),
    )


def _operand_schema(operand: Operand) -> OperandSchema:
    return OperandSchema(
        kind=operand.kind, period=operand.period, width=operand.width, value=operand.value
    )

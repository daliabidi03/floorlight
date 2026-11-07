"""La décision d'une stratégie en direct, dite en français (EXT-16, F-EXT-08)."""

from dataclasses import dataclass
from decimal import Decimal

from app.domain.backtest.description import describe_conditions
from app.domain.backtest.engine import TradeReason, decide_at_close
from app.domain.backtest.rules import StrategyRules
from floorlight_execution_model import OrderSide

HOLD_REASON = "Aucune condition n'est remplie à cette clôture : la stratégie ne fait rien."
FIRST_DAY_REASON = "la stratégie entre sur le marché dès son premier jour"


@dataclass(frozen=True, slots=True)
class LiveDecision:
    """`action` : BUY, SELL ou HOLD ; `reason` : « acheté parce que… »."""

    action: str
    reason: str


def live_decision(
    rules: StrategyRules,
    closes: list[Decimal],
    quantity: Decimal,
    entry_price: Decimal | None,
    has_entered: bool,
) -> LiveDecision:
    decided = decide_at_close(rules, closes, quantity, entry_price, has_entered)
    if decided is None:
        return LiveDecision("HOLD", HOLD_REASON)
    side, why = decided
    if side is OrderSide.BUY:
        return LiveDecision("BUY", f"Acheté parce que {_entry_reason(rules)}.")
    return LiveDecision("SELL", f"Vendu parce que {_exit_reason(rules, why)}.")


def _entry_reason(rules: StrategyRules) -> str:
    if not rules.entry:
        return FIRST_DAY_REASON
    return describe_conditions(rules.entry, rules.entry_match)


def _exit_reason(rules: StrategyRules, why: TradeReason) -> str:
    if why is TradeReason.STOP_LOSS:
        return "la clôture a touché le stop-loss de la stratégie"
    if why is TradeReason.TAKE_PROFIT:
        return "la clôture a atteint le take-profit de la stratégie"
    return describe_conditions(rules.exit, rules.exit_match)

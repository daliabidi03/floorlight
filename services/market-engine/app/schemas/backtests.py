"""Schémas des backtests et de leurs calculs (ANA-03 à ANA-05, UI-09 ; ADR-002 D8, ADR-021)."""

from datetime import date, datetime
from decimal import Decimal
from typing import Self
from uuid import UUID

from pydantic import Field, model_validator

from app.domain.backtest.description import describe_rules
from app.domain.backtest.engine import EquityPoint, Trade, TradeReason
from app.domain.backtest.explanation import ExplanationSection, explain_backtest
from app.domain.backtest.library import StrategyTemplate
from app.domain.backtest.metrics import RISK_FREE_RATE, BacktestMetrics
from app.domain.backtest.performance import BacktestPerformance
from app.domain.backtest.rules import MAX_PROTECTION, MIN_PROTECTION
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.schemas.strategy_rules import StrategyRulesSchema, to_rules_schema
from app.services.backtest_repository import BacktestSummary, StoredBacktest, StoredStrategy
from app.services.backtest_service import CUSTOM_NAME_MAX_LENGTH, MAX_STRATEGIES, NAME_MAX_LENGTH
from app.services.candle_repository import HistoryRange
from app.services.data_source_repository import DataSource
from floorlight_execution_model import OrderSide
from floorlight_jobs import Job, JobStatus

# Capital de départ : de 100 à 100 millions, au centime
MIN_CAPITAL = Decimal(100)
MAX_CAPITAL = Decimal(100_000_000)
# Valeurs des courbes rendues au centime : l'écran et l'export n'en montrent pas plus
CURVE_QUANTUM = Decimal("0.01")
# Série de drawdown arrondie au millionième (0,0001 %) : assez pour l'écran, et une réponse légère
DRAWDOWN_DECIMALS = 6


class TemplateParameterResponse(CamelModel):
    name: str = Field(examples=["fast"])
    label: str = Field(examples=["Moyenne courte"])
    default: float
    minimum: float
    maximum: float
    step: float
    unit: str = Field(examples=["séances"])


class StrategyTemplateResponse(CamelModel):
    id: str = Field(examples=["moving-average-crossover"])
    name: str
    description: str = Field(description="L'idée de la stratégie, en langage simple")
    works_when: str = Field(description="Quand elle marche")
    fails_when: str = Field(description="Quand elle échoue")
    parameters: list[TemplateParameterResponse]
    rules: StrategyRulesSchema = Field(
        description="Ses règles avec les paramètres par défaut : point de départ du constructeur"
    )
    rules_text: list[str] = Field(description="Ces règles en français simple")


class StrategyChoiceRequest(CamelModel):
    """Une stratégie de la bibliothèque (`templateId`, `parameters`), ou une stratégie construite
    sans code (`name`, `rules`) : l'une ou l'autre."""

    template_id: str | None = Field(default=None, examples=["moving-average-crossover"])
    parameters: dict[str, float] = Field(
        default_factory=dict,
        description="Valeurs choisies ; un paramètre absent prend sa valeur par défaut",
        examples=[{"fast": 20, "slow": 50}],
    )
    name: str | None = Field(default=None, min_length=1, max_length=CUSTOM_NAME_MAX_LENGTH)
    rules: StrategyRulesSchema | None = None

    @model_validator(mode="after")
    def check_kind(self) -> Self:
        if (self.template_id is None) == (self.rules is None):
            raise ValueError("Une stratégie de la bibliothèque, ou des règles construites")
        if self.rules is not None and self.name is None:
            raise ValueError("Une stratégie construite a un nom")
        return self


class BacktestCreateRequest(CamelModel):
    name: str | None = Field(default=None, min_length=1, max_length=NAME_MAX_LENGTH)
    symbol: str = Field(examples=["KO"])
    first_day: date = Field(examples=["2021-01-04"])
    last_day: date = Field(examples=["2025-12-31"])
    initial_capital: Decimal = Field(
        ge=MIN_CAPITAL,
        le=MAX_CAPITAL,
        decimal_places=2,
        description="Dans la devise de cotation de l'instrument",
        examples=["10000"],
    )
    strategies: list[StrategyChoiceRequest] = Field(min_length=1, max_length=MAX_STRATEGIES)
    stop_loss: Decimal | None = Field(
        default=None,
        ge=MIN_PROTECTION,
        le=MAX_PROTECTION,
        description="Stop-loss commun, fraction du prix d'entrée (0.05 = 5 %) : pour chaque "
        "stratégie qui n'a pas le sien, sauf la référence achat-conservation",
        examples=["0.05"],
    )
    take_profit: Decimal | None = Field(
        default=None,
        ge=MIN_PROTECTION,
        le=MAX_PROTECTION,
        description="Take-profit commun, fraction du prix d'entrée, mêmes règles",
        examples=["0.10"],
    )


class HistoryRangeResponse(CamelModel):
    """Les jours qu'un backtest de l'instrument peut couvrir."""

    symbol: str = Field(examples=["KO"])
    first_day: date
    last_day: date
    sessions: int = Field(
        description="Séances de l'historique : un calcul qui en demande plus est signalé avant "
        "son lancement (EXT-33)",
        examples=[1260],
    )
    is_synthetic: bool = Field(description="Vrai si l'historique est synthétique (étiqueté)")


class JobResponse(CamelModel):
    """Un calcul long (ADR-002 D8) : suivi en direct sur `/user/queue/jobs`, ou relu ici."""

    job_id: UUID
    kind: str = Field(examples=["backtest"])
    status: JobStatus
    progress: int = Field(ge=0, le=100)
    message: str = Field(description="Étape en cours, en français", examples=["Stratégie 2 sur 4"])
    result_id: UUID | None = Field(description="Le résultat (ex. le backtest), une fois réussi")
    error: str | None = Field(description="Ce qui a échoué, expliqué, si le calcul a échoué")
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None


class BacktestMetricsResponse(CamelModel):
    final_value: Decimal
    total_return: float = Field(description="Fraction : 0,12 = +12 %")
    annualized_return: float | None
    annualized_volatility: float | None
    sharpe_ratio: float | None
    max_drawdown: float = Field(description="Fraction positive : 0,25 = baisse de 25 %")
    trade_count: int
    fees_paid: Decimal = Field(description="Frais de courtage")
    execution_costs: Decimal = Field(description="Coût de la fourchette et de l'impact de marché")
    trading_days: int


class EquityPointResponse(CamelModel):
    day: date
    value: Decimal = Field(description="Valeur à la clôture, au centime")


class TradeResponse(CamelModel):
    day: date
    side: OrderSide
    reason: TradeReason
    quantity: Decimal
    price: Decimal
    notional: Decimal
    commission: Decimal
    spread_cost: Decimal
    impact_cost: Decimal


class PositionStatisticsResponse(CamelModel):
    """Positions refermées (F-STR-13) : un achat, puis la ou les ventes qui ramènent la quantité à
    zéro ; résultats nets de tous les coûts, dans la devise de cotation. Une position encore
    ouverte à la dernière séance n'est pas comptée (`hasOpenPosition`)."""

    closed_positions: int = Field(ge=0)
    winning_positions: int = Field(ge=0, description="Résultat net strictement positif")
    losing_positions: int = Field(ge=0, description="Résultat net strictement négatif")
    win_rate: float | None = Field(
        description="Fraction gagnantes / refermées (0,6 = 60 %) ; aucune si rien n'est refermé"
    )
    average_gain: Decimal | None = Field(description="Moyenne des positions gagnantes")
    average_loss: Decimal | None = Field(
        description="Moyenne des positions perdantes (nombre négatif)"
    )
    best_position: Decimal | None
    worst_position: Decimal | None
    profit_factor: float | None = Field(
        description="Somme des gains / somme des pertes ; aucun sans position perdante"
    )
    has_open_position: bool = Field(description="Vrai si une position reste ouverte à la fin")


class MonthlyReturnResponse(CamelModel):
    month: str = Field(pattern=r"^\d{4}-\d{2}$", examples=["2024-03"])
    last_day: date = Field(description="Dernière séance du mois dans la période")
    simple_return: float = Field(
        description="De la valeur de fin du mois précédent (ou du capital) à la sienne (F-STR-10)"
    )


class BacktestPerformanceResponse(CamelModel):
    """Mesures tirées du journal des ordres et de la courbe de valeur (EXT-237)."""

    positions: PositionStatisticsResponse
    monthly_returns: list[MonthlyReturnResponse] = Field(
        description="Le premier et le dernier mois peuvent être partiels (bornes de la période)"
    )
    drawdown: list[float] = Field(
        description="Une valeur par point de `equity`, dans le même ordre : 1 - valeur / plus "
        "haut atteint (capital de départ compris), arrondie au millionième (F-STR-14) ; son "
        "maximum est `metrics.maxDrawdown`"
    )


class ExplanationSectionResponse(CamelModel):
    """Une partie du rapport expliqué (EXT-34) : chaque phrase est calculée à partir du résultat."""

    title: str = Field(examples=["Face à l'achat-conservation"])
    sentences: list[str]


class StrategyResultResponse(CamelModel):
    key: str = Field(examples=["s1"])
    name: str
    template_id: str | None = Field(description="Aucun pour une stratégie construite sans code")
    parameters: dict[str, float]
    rules: StrategyRulesSchema
    rules_text: list[str] = Field(description="Les règles en français simple")
    metrics: BacktestMetricsResponse
    equity: list[EquityPointResponse]
    trades: list[TradeResponse]
    explanation: list[ExplanationSectionResponse] = Field(
        description="Pourquoi ce résultat : comparaison, opérations, mois décisifs, frais, plus "
        "forte baisse et conclusion, calculés à partir des chiffres (EXT-34)"
    )
    performance: BacktestPerformanceResponse | None = Field(
        description="Absent (null) pour un backtest calculé avant EXT-237 : mesures non "
        "calculées pour ce backtest"
    )


class BacktestResponse(CamelModel):
    id: UUID
    job_id: UUID
    name: str
    symbol: str
    currency: str = Field(description="Devise de cotation : capital, valeurs et frais")
    first_day: date
    last_day: date
    initial_capital: Decimal
    is_synthetic: bool = Field(description="Vrai si une partie de l'historique est synthétique")
    sources: list[DataSourceResponse]
    execution_model_version: str
    execution_parameters_version: int
    risk_free_rate: float = Field(description="Taux sans risque du Sharpe (0, ADR-021)")
    created_at: datetime
    strategies: list[StrategyResultResponse]


class StrategyOutcomeResponse(CamelModel):
    name: str
    total_return: float


class BacktestSummaryResponse(CamelModel):
    id: UUID
    name: str
    symbol: str
    currency: str
    first_day: date
    last_day: date
    initial_capital: Decimal
    is_synthetic: bool
    created_at: datetime
    strategies: list[StrategyOutcomeResponse]


def to_template_response(template: StrategyTemplate) -> StrategyTemplateResponse:
    return StrategyTemplateResponse(
        id=template.id,
        name=template.name,
        description=template.description,
        works_when=template.works_when,
        fails_when=template.fails_when,
        parameters=[
            TemplateParameterResponse(
                name=parameter.name,
                label=parameter.label,
                default=parameter.default,
                minimum=parameter.minimum,
                maximum=parameter.maximum,
                step=parameter.step,
                unit=parameter.unit,
            )
            for parameter in template.parameters
        ],
        rules=to_rules_schema(template.build({})),
        rules_text=describe_rules(template.build({})),
    )


def to_job_response(job: Job) -> JobResponse:
    return JobResponse(
        job_id=job.id,
        kind=job.kind,
        status=job.status,
        progress=job.progress,
        message=job.message,
        result_id=job.result_id,
        error=job.error,
        created_at=job.created_at,
        started_at=job.started_at,
        finished_at=job.finished_at,
    )


def to_backtest_response(backtest: StoredBacktest, sources: list[DataSource]) -> BacktestResponse:
    explanations = explain_backtest(
        backtest.strategies, backtest.initial_capital, backtest.currency
    )
    return BacktestResponse(
        id=backtest.id,
        job_id=backtest.job_id,
        name=backtest.name,
        symbol=backtest.symbol,
        currency=backtest.currency,
        first_day=backtest.first_day,
        last_day=backtest.last_day,
        initial_capital=backtest.initial_capital,
        is_synthetic=backtest.is_synthetic,
        sources=[to_source_response(source) for source in sources],
        execution_model_version=backtest.execution_model_version,
        execution_parameters_version=backtest.execution_parameters_version,
        risk_free_rate=RISK_FREE_RATE,
        created_at=backtest.created_at,
        strategies=[
            _strategy_response(strategy, explanations[strategy.key])
            for strategy in backtest.strategies
        ],
    )


def to_summary_response(summary: BacktestSummary) -> BacktestSummaryResponse:
    return BacktestSummaryResponse(
        id=summary.id,
        name=summary.name,
        symbol=summary.symbol,
        currency=summary.currency,
        first_day=summary.first_day,
        last_day=summary.last_day,
        initial_capital=summary.initial_capital,
        is_synthetic=summary.is_synthetic,
        created_at=summary.created_at,
        strategies=[
            StrategyOutcomeResponse(name=outcome.name, total_return=outcome.total_return)
            for outcome in summary.outcomes
        ],
    )


def _strategy_response(
    strategy: StoredStrategy, explanation: tuple[ExplanationSection, ...]
) -> StrategyResultResponse:
    return StrategyResultResponse(
        key=strategy.key,
        name=strategy.name,
        template_id=strategy.template_id,
        parameters=strategy.parameters,
        rules=to_rules_schema(strategy.rules),
        rules_text=describe_rules(strategy.rules),
        metrics=to_metrics_response(strategy.metrics),
        equity=[_point_response(point) for point in strategy.equity],
        trades=[_trade_response(trade) for trade in strategy.trades],
        explanation=[
            ExplanationSectionResponse(title=section.title, sentences=list(section.sentences))
            for section in explanation
        ],
        performance=(
            None if strategy.performance is None else _performance_response(strategy.performance)
        ),
    )


def _performance_response(performance: BacktestPerformance) -> BacktestPerformanceResponse:
    positions = performance.positions
    return BacktestPerformanceResponse(
        positions=PositionStatisticsResponse(
            closed_positions=positions.closed_positions,
            winning_positions=positions.winning_positions,
            losing_positions=positions.losing_positions,
            win_rate=positions.win_rate,
            average_gain=_cents(positions.average_gain),
            average_loss=_cents(positions.average_loss),
            best_position=_cents(positions.best_position),
            worst_position=_cents(positions.worst_position),
            profit_factor=positions.profit_factor,
            has_open_position=positions.has_open_position,
        ),
        monthly_returns=[
            MonthlyReturnResponse(
                month=month.last_day.strftime("%Y-%m"),
                last_day=month.last_day,
                simple_return=month.simple_return,
            )
            for month in performance.monthly_returns
        ],
        drawdown=[round(value, DRAWDOWN_DECIMALS) for value in performance.drawdown],
    )


def _cents(amount: Decimal | None) -> Decimal | None:
    return None if amount is None else amount.quantize(CURVE_QUANTUM)


def to_metrics_response(metrics: BacktestMetrics) -> BacktestMetricsResponse:
    return BacktestMetricsResponse(
        final_value=metrics.final_value,
        total_return=metrics.total_return,
        annualized_return=metrics.annualized_return,
        annualized_volatility=metrics.annualized_volatility,
        sharpe_ratio=metrics.sharpe_ratio,
        max_drawdown=metrics.max_drawdown,
        trade_count=metrics.trade_count,
        fees_paid=metrics.fees_paid,
        execution_costs=metrics.execution_costs,
        trading_days=metrics.trading_days,
    )


def _point_response(point: EquityPoint) -> EquityPointResponse:
    return EquityPointResponse(day=point.day, value=point.value.quantize(CURVE_QUANTUM))


def _trade_response(trade: Trade) -> TradeResponse:
    return TradeResponse(
        day=trade.day,
        side=trade.side,
        reason=trade.reason,
        quantity=trade.quantity,
        price=trade.price,
        notional=trade.notional,
        commission=trade.commission,
        spread_cost=trade.spread_cost,
        impact_cost=trade.impact_cost,
    )


def to_history_range_response(bounds: HistoryRange) -> HistoryRangeResponse:
    return HistoryRangeResponse(
        symbol=bounds.symbol,
        first_day=bounds.first_day,
        last_day=bounds.last_day,
        sessions=bounds.sessions,
        is_synthetic=bounds.is_synthetic,
    )

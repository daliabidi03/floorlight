"""Le guide du backtest (EXT-77) : chaque mesure d'un résultat est expliquée, et rien d'autre."""

from app.domain.backtest.guide import METRICS, STEPS
from app.schemas.backtests import BacktestMetricsResponse


def test_every_measure_of_a_result_is_explained() -> None:
    fields = {
        field.alias or name
        for name, field in BacktestMetricsResponse.model_fields.items()
        if name not in {"final_value", "trading_days"}
    }

    assert {metric.code for metric in METRICS} == fields
    assert all(metric.how and metric.meaning and metric.formula for metric in METRICS)


def test_the_chain_names_its_tool_at_each_step() -> None:
    assert [step.title for step in STEPS][2] == "Les ordres"
    assert "libs/execution-model" in STEPS[2].tool
    assert "252" in next(metric.how for metric in METRICS if metric.code == "annualizedReturn")

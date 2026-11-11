"""Contrat du guide « Comment ce résultat est obtenu » (EXT-77)."""

from pydantic import Field

from app.domain.backtest.guide import METRICS, STEPS
from app.schemas.catalogue import CamelModel


class BacktestGuideStepResponse(CamelModel):
    title: str
    tool: str = Field(description="L'outil qui fait cette étape")
    text: str


class MetricGuideResponse(CamelModel):
    code: str = Field(description="Le nom de la mesure dans un backtest", examples=["sharpeRatio"])
    label: str
    glossary_code: str
    how: str = Field(description="Comment on l'obtient")
    meaning: str = Field(description="Ce qu'elle dit")
    formula: str = Field(description="La fiche de docs/formules.md", examples=["F-STR-02"])


class BacktestGuideResponse(CamelModel):
    steps: list[BacktestGuideStepResponse]
    metrics: list[MetricGuideResponse]


def to_backtest_guide() -> BacktestGuideResponse:
    return BacktestGuideResponse(
        steps=[
            BacktestGuideStepResponse(title=step.title, tool=step.tool, text=step.text)
            for step in STEPS
        ],
        metrics=[
            MetricGuideResponse(
                code=metric.code,
                label=metric.label,
                glossary_code=metric.glossary_code,
                how=metric.how,
                meaning=metric.meaning,
                formula=metric.formula,
            )
            for metric in METRICS
        ],
    )

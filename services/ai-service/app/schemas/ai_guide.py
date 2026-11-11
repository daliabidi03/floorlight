"""Contrat du guide de l'IA des marchés (EXT-73) : questions, chaîne, modèles et signaux."""

from pydantic import Field

from app.schemas.trend import CamelModel
from app.services.ai_guide import (
    MODELS,
    QUESTIONS,
    SIGNALS,
    TREND_STEPS,
    ModelGuide,
    SignalGuide,
    ThresholdUnit,
)


class GuideQuestionResponse(CamelModel):
    question: str
    answer: str


class GuideStepResponse(CamelModel):
    title: str
    text: str


class ModelGuideResponse(CamelModel):
    code: str = Field(examples=["XGBOOST"])
    label: str
    family: str = Field(description="Référence, statistique, arbres de décision, réseau…")
    built: str = Field(description="Comment il est construit")
    trained: str = Field(description="Comment il est entraîné")
    used: str = Field(description="Comment il est utilisé")
    explained: str = Field(description="Comment sa prévision est expliquée")


class ThresholdResponse(CamelModel):
    label: str
    value: float = Field(description="Le réglage appliqué par le code")
    unit: ThresholdUnit


class SignalGuideResponse(CamelModel):
    code: str = Field(examples=["Z_SCORE"])
    title: str
    glossary_code: str
    method: str
    meaning: str = Field(description="Ce qu'il veut dire, et d'où il vient")
    standard: str = Field(description="La norme ou la référence suivie")
    example: str
    thresholds: list[ThresholdResponse]


class AiGuideResponse(CamelModel):
    questions: list[GuideQuestionResponse]
    trend_steps: list[GuideStepResponse]
    models: list[ModelGuideResponse]
    signals: list[SignalGuideResponse]


def _model(model: ModelGuide) -> ModelGuideResponse:
    return ModelGuideResponse(
        code=model.code,
        label=model.label,
        family=model.family,
        built=model.built,
        trained=model.trained,
        used=model.used,
        explained=model.explained,
    )


def _signal(signal: SignalGuide) -> SignalGuideResponse:
    return SignalGuideResponse(
        code=signal.code,
        title=signal.title,
        glossary_code=signal.glossary_code,
        method=signal.method,
        meaning=signal.meaning,
        standard=signal.standard,
        example=signal.example,
        thresholds=[
            ThresholdResponse(label=item.label, value=item.value, unit=item.unit)
            for item in signal.thresholds
        ],
    )


def to_ai_guide() -> AiGuideResponse:
    return AiGuideResponse(
        questions=[GuideQuestionResponse(question=q.question, answer=q.answer) for q in QUESTIONS],
        trend_steps=[GuideStepResponse(title=step.title, text=step.text) for step in TREND_STEPS],
        models=[_model(model) for model in MODELS],
        signals=[_signal(signal) for signal in SIGNALS],
    )

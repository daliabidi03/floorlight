"""Le guide du stress testing (EXT-69) : chaque question, sa réponse et ses sources."""

from collections.abc import Mapping, Sequence

from pydantic import Field

from app.domain.bank_panel import (
    BASE_YEAR,
    Bank,
    BankType,
    IndicatorCode,
    indicator_label,
    projection_years,
)
from app.domain.stress_chain import CreditSensitivity
from app.domain.stress_guide import (
    CHAIN_STEPS,
    CHANNEL_LABELS,
    DATA_ANSWERS,
    DATA_SOURCES,
    IMPORTANCE_REASONS,
    INDICATOR_GUIDES,
    LIMITS,
    MODEL_ANSWERS,
    PURPOSE_ANSWERS,
    TERM_GUIDES,
    VARIABLE_GUIDES,
    GuideAnswer,
    Importance,
    SourceRef,
    ThresholdBasis,
    bank_choice,
    scenario_rationale,
)
from app.domain.stress_outcome import Threshold
from app.domain.stress_scenarios import MAX_HORIZON_YEARS, SHOCK_LABELS, SHOCK_UNITS
from app.domain.stress_transparency import WHY_ANSWERS, worked_example
from app.schemas.banks import CamelModel
from app.schemas.stress_tests import ScenarioResponse, to_scenario_response
from app.services.scenario_service import ListedScenario

CONVENTIONAL_SECTOR = "CONVENTIONAL-SECTOR"
ISLAMIC_SECTOR = "ISLAMIC-SECTOR"


class GuideAnswerResponse(CamelModel):
    question: str
    answer: str


class SourceResponse(CamelModel):
    name: str
    url: str = Field(description="Le site officiel")
    note: str
    retrieved_on: str = Field(default="", description="Date de récupération, AAAA-MM-JJ")
    licence: str = ""
    taken: str = Field(default="", description="Ce qu'on en prend tel quel")
    computed: str = Field(default="", description="Ce qu'on en calcule")


class ChainStepResponse(CamelModel):
    title: str
    text: str


class IndicatorGuideResponse(CamelModel):
    code: IndicatorCode
    label: str = Field(description="Le nom chez une banque conventionnelle")
    islamic_label: str = Field(description="Le nom chez une banque islamique (ADR-003)")
    definition: str
    why: str
    orange: float = Field(description="Le seuil orange en vigueur")
    red: float
    is_low_bad: bool
    basis: ThresholdBasis
    basis_text: str
    source: SourceResponse | None
    conventional_value: float | None = Field(
        description="Les banques conventionnelles au départ (calculé d'après la BCT)"
    )
    islamic_value: float | None = Field(
        description="Les banques islamiques au départ (publié par la BCT)"
    )
    importance: Importance = Field(description="Repère d'importance (EXT-177)")
    importance_reason: str


class VariableGuideResponse(CamelModel):
    variable: str
    label: str
    unit: str
    meaning: str
    why: str
    channels: list[str] = Field(description="Les canaux de perte qu'elle touche")


class ScenarioGuideResponse(ScenarioResponse):
    rationale: str = Field(description="D'où viennent ses valeurs")


class BankGuideResponse(CamelModel):
    code: str
    name: str
    bank_type: BankType
    origin: str = Field(description="REPORTED, COMPUTED ou SYNTHETIC")
    why: str
    members: list[SourceResponse] = Field(description="Les banques réelles qu'elle réunit")


class SensitivityResponse(CamelModel):
    gdp_growth: float = Field(description="Variation relative des créances classées par point")
    unemployment: float
    policy_rate: float = Field(description="Fixée à zéro : son signe est faux dans l'historique")


class CalculationStepResponse(CamelModel):
    title: str
    formula: str
    explanation: str
    example: str = Field(description="L'étape chiffrée sur l'exemple, calculée par la chaîne")


class WhyAnswerResponse(CamelModel):
    question: str
    answer: str
    sources: list[str]


class TermGuideResponse(CamelModel):
    code: str
    term: str
    definition: str
    why: str
    importance: Importance
    importance_reason: str


class StressGuideResponse(CamelModel):
    base_year: int = Field(description="Les bilans de départ, en fin d'année")
    years: list[int] = Field(description="Les années d'un scénario complet")
    purpose: list[GuideAnswerResponse]
    chain: list[ChainStepResponse]
    indicators: list[IndicatorGuideResponse]
    terms: list[TermGuideResponse] = Field(description="Les termes techniques expliqués (EXT-177)")
    variables: list[VariableGuideResponse]
    scenarios: list[ScenarioGuideResponse]
    data: list[GuideAnswerResponse]
    sources: list[SourceResponse]
    banks: list[BankGuideResponse]
    models: list[GuideAnswerResponse]
    sensitivity: SensitivityResponse
    limits: list[str]
    example_bank: str = Field(description="La banque de l'exemple chiffré (EXT-137)")
    example_scenario: str
    calculation: list[CalculationStepResponse]
    why: list[WhyAnswerResponse]


def _answers(answers: Sequence[GuideAnswer]) -> list[GuideAnswerResponse]:
    return [GuideAnswerResponse(question=item.question, answer=item.answer) for item in answers]


def _source(source: SourceRef) -> SourceResponse:
    return SourceResponse(
        name=source.name,
        url=source.url,
        note=source.note,
        retrieved_on=source.retrieved_on,
        licence=source.licence,
        taken=source.taken,
        computed=source.computed,
    )


def _indicator(
    code: IndicatorCode,
    threshold: Threshold,
    starting_values: Mapping[str, Mapping[IndicatorCode, float]],
) -> IndicatorGuideResponse:
    guide = INDICATOR_GUIDES[code]
    return IndicatorGuideResponse(
        code=code,
        label=indicator_label(code, BankType.CONVENTIONAL),
        islamic_label=indicator_label(code, BankType.ISLAMIC),
        definition=guide.definition,
        why=guide.why,
        orange=threshold.orange,
        red=threshold.red,
        is_low_bad=threshold.is_low_bad,
        basis=guide.basis,
        basis_text=guide.basis_text,
        source=None if guide.source is None else _source(guide.source),
        conventional_value=starting_values.get(CONVENTIONAL_SECTOR, {}).get(code),
        islamic_value=starting_values.get(ISLAMIC_SECTOR, {}).get(code),
        importance=guide.importance,
        importance_reason=IMPORTANCE_REASONS[guide.importance],
    )


def to_stress_guide(
    thresholds: Mapping[IndicatorCode, Threshold],
    scenarios: Sequence[ListedScenario],
    banks: Sequence[Bank],
    starting_values: Mapping[str, Mapping[IndicatorCode, float]],
    sensitivity: CreditSensitivity,
    example_bank: Bank,
) -> StressGuideResponse:
    """Le guide, avec les seuils en vigueur et les scénarios disponibles aujourd'hui."""
    return StressGuideResponse(
        base_year=BASE_YEAR,
        years=projection_years(MAX_HORIZON_YEARS),
        purpose=_answers(PURPOSE_ANSWERS),
        chain=[ChainStepResponse(title=step.title, text=step.text) for step in CHAIN_STEPS],
        indicators=[_indicator(code, thresholds[code], starting_values) for code in IndicatorCode],
        terms=[
            TermGuideResponse(
                code=term.code,
                term=term.term,
                definition=term.definition,
                why=term.why,
                importance=term.importance,
                importance_reason=IMPORTANCE_REASONS[term.importance],
            )
            for term in TERM_GUIDES
        ],
        variables=[
            VariableGuideResponse(
                variable=variable.value,
                label=SHOCK_LABELS[variable],
                unit=SHOCK_UNITS[variable],
                meaning=guide.meaning,
                why=guide.why,
                channels=[CHANNEL_LABELS[channel] for channel in guide.channels],
            )
            for variable, guide in VARIABLE_GUIDES.items()
        ],
        scenarios=[
            ScenarioGuideResponse(
                **to_scenario_response(item.kind, item.scenario).model_dump(by_alias=False),
                rationale=scenario_rationale(item.kind, item.scenario.code),
            )
            for item in scenarios
        ],
        data=_answers(DATA_ANSWERS),
        sources=[_source(source) for source in DATA_SOURCES],
        banks=[
            BankGuideResponse(
                code=bank.code,
                name=bank.name,
                bank_type=bank.bank_type,
                origin=bank.origin.value,
                why=bank_choice(bank.code).why,
                members=[_source(member) for member in bank_choice(bank.code).members],
            )
            for bank in banks
        ],
        models=_answers(MODEL_ANSWERS),
        sensitivity=SensitivityResponse(
            gdp_growth=sensitivity.gdp_growth,
            unemployment=sensitivity.unemployment,
            policy_rate=sensitivity.policy_rate,
        ),
        limits=list(LIMITS),
        example_bank=example_bank.name,
        example_scenario="Récession, niveau « Modéré »",
        calculation=[
            CalculationStepResponse(
                title=step.title,
                formula=step.formula,
                explanation=step.explanation,
                example=step.example,
            )
            for step in worked_example(example_bank, sensitivity)
        ],
        why=[
            WhyAnswerResponse(
                question=item.question, answer=item.answer, sources=list(item.sources)
            )
            for item in WHY_ANSWERS
        ],
    )

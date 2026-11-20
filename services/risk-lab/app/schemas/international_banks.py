"""Les banques du stress test européen et la comparaison à l'EBA (EXT-172, EXT-173)."""

from pydantic import Field

from app.domain.eba_banks import SupervisoryComparison, gap_reason
from app.domain.eba_channels import CHANNEL_LABELS, Channel
from app.domain.stress_scenarios import SHOCK_LABELS
from app.ml.eba_recalibration import (
    SCHEME_LABELS,
    AblationKind,
    Metrics,
    Recalibration,
    Scheme,
    recalibration_answer,
)
from app.schemas.banks import CamelModel

COMPARISON_METHOD = (
    "Chaque banque du stress test européen 2025 est stressée par notre chaîne, à partir de son "
    "bilan de fin 2024 publié par l'EBA (exercice de transparence 2025), sous le scénario "
    "adverse officiel de l'ESRB pour son pays, en écart au scénario de base. On compare la "
    "baisse du ratio CET1 au plus bas, la nôtre et celle publiée par l'EBA. La sensibilité du "
    "crédit est celle de tous nos tests, estimée sur les banques américaines (FDIC)."
)


class SupervisoryComparisonRowResponse(CamelModel):
    bank_code: str = Field(description="Le code pour stresser cette banque")
    name: str
    country: str = Field(description="Code ISO 3166 à deux lettres")
    eba_start: float = Field(description="CET1 de départ publié par l'EBA, en %")
    eba_minimum: float = Field(description="CET1 au plus bas publié par l'EBA, en %")
    eba_depletion: float = Field(description="Baisse au plus bas selon l'EBA, en points")
    our_start: float = Field(description="Notre CET1 de départ, en %")
    our_minimum: float
    our_depletion: float
    gap: float = Field(description="Notre baisse moins celle de l'EBA, en points")
    main_driver: str | None = Field(description="Le choc qui pèse le plus dans notre baisse")
    reason: str
    recalibrated_depletion: float | None = Field(
        default=None,
        description="Baisse recalée sur les expositions, prédite sans cette banque (F-ST-32)",
    )


class SupervisorySourceResponse(CamelModel):
    name: str
    url: str
    licence: str


RECALIBRATION_METHOD = (
    "La baisse publiée par l'EBA est expliquée par une combinaison de canaux tirés des "
    "expositions de fin 2024 (crédit par catégorie, titres souverains par pays émetteur, risque "
    "de marché, risque opérationnel, résultat avant provisions) et de notre propre baisse. Les "
    "poids sont positifs ou nuls, la liste des canaux fixée avant tout calcul. Chaque banque est "
    "jugée par un modèle ajusté sans elle ; rien ne vient des résultats du stress test."
)
RECALIBRATION_LIMIT = (
    "Un recalage statistique sur 56 banques européennes : il ne s'applique pas aux banques "
    "tunisiennes, dont les stress tests restent ceux de notre chaîne."
)


class ValidationMetricsResponse(CamelModel):
    count: int
    rank_correlation: float = Field(description="Corrélation des rangs de Spearman, -1 à 1")
    mean_gap: float = Field(description="Écart moyen à la baisse de l'EBA, en points")
    close_count: int = Field(description="Banques à un point près")
    within_two: int = Field(description="Banques à deux points près")
    median_depletion: float = Field(description="Baisse médiane, en points")


class ValidationSchemeResponse(CamelModel):
    scheme: Scheme
    label: str
    before: ValidationMetricsResponse
    after: ValidationMetricsResponse


class AblationResponse(CamelModel):
    kind: AblationKind
    label: str
    rank_correlation: float
    mean_gap: float


class ChannelWeightResponse(CamelModel):
    channel: Channel
    label: str
    weight: float = Field(description="Poids du canal, ajusté sur les 56 banques")


class RecalibrationResponse(CamelModel):
    answer: str
    method: str = RECALIBRATION_METHOD
    limit: str = RECALIBRATION_LIMIT
    intercept: float = Field(description="Constante du recalage, en points")
    weights: list[ChannelWeightResponse]
    schemes: list[ValidationSchemeResponse]
    ablations: list[AblationResponse] = Field(
        description="Le même recalage sur une partie des canaux, en cinq blocs"
    )


def _metrics(item: Metrics) -> ValidationMetricsResponse:
    """Les points de CET1 partent exacts : l'écran les arrondit une seule fois.

    Arrondis ici à deux décimales puis à l'écran à une, ils faisaient un double arrondi
    (0,946 → 0,95 → « 1,0 » au lieu de « 0,9 », 19/11/2026).
    """
    return ValidationMetricsResponse(
        count=item.count,
        rank_correlation=round(item.rank_correlation, 2),
        mean_gap=item.mean_gap,
        close_count=item.close_count,
        within_two=item.within_two,
        median_depletion=item.median_depletion,
    )


def to_recalibration(recalibration: Recalibration) -> RecalibrationResponse:
    return RecalibrationResponse(
        answer=recalibration_answer(recalibration),
        intercept=round(recalibration.fit.intercept, 3),
        weights=[
            ChannelWeightResponse(channel=code, label=CHANNEL_LABELS[code], weight=round(weight, 3))
            for code, weight in recalibration.fit.weights.items()
        ],
        schemes=[
            ValidationSchemeResponse(
                scheme=item.scheme,
                label=SCHEME_LABELS[item.scheme],
                before=_metrics(item.before),
                after=_metrics(item.after),
            )
            for item in recalibration.schemes
        ],
        ablations=[
            AblationResponse(
                kind=item.kind,
                label=item.label,
                rank_correlation=round(item.after.rank_correlation, 2),
                mean_gap=item.after.mean_gap,
            )
            for item in recalibration.ablations
        ],
    )


class SupervisoryComparisonResponse(CamelModel):
    answer: str
    close_count: int = Field(description="Banques retrouvées à un point près")
    rank_correlation: float = Field(description="Corrélation des rangs de Spearman, -1 à 1")
    median_eba_depletion: float
    median_our_depletion: float
    method: str = COMPARISON_METHOD
    sources: list[SupervisorySourceResponse]
    banks: list[SupervisoryComparisonRowResponse]
    recalibration: RecalibrationResponse | None = Field(
        default=None, description="Notre chaîne recalée sur les expositions publiées (F-ST-32)"
    )


def to_comparison_row(
    item: SupervisoryComparison, recalibrated: float | None = None
) -> SupervisoryComparisonRowResponse:
    return SupervisoryComparisonRowResponse(
        bank_code=f"EBA-{item.lei}",
        name=item.name,
        country=item.country,
        eba_start=item.eba_start,
        eba_minimum=item.eba_minimum,
        eba_depletion=item.eba_depletion,
        our_start=item.our_start,
        our_minimum=item.our_minimum,
        our_depletion=item.our_depletion,
        gap=item.gap,
        main_driver=None if item.main_driver is None else SHOCK_LABELS[item.main_driver],
        reason=gap_reason(item),
        recalibrated_depletion=recalibrated,
    )

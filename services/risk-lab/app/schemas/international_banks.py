"""Les banques du stress test européen et la comparaison à l'EBA (EXT-172, EXT-173)."""

from pydantic import Field

from app.domain.eba_banks import SupervisoryComparison, gap_reason
from app.domain.stress_scenarios import SHOCK_LABELS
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


class SupervisorySourceResponse(CamelModel):
    name: str
    url: str
    licence: str


class SupervisoryComparisonResponse(CamelModel):
    answer: str
    close_count: int = Field(description="Banques retrouvées à un point près")
    rank_correlation: float = Field(description="Corrélation des rangs de Spearman, -1 à 1")
    median_eba_depletion: float
    median_our_depletion: float
    method: str = COMPARISON_METHOD
    sources: list[SupervisorySourceResponse]
    banks: list[SupervisoryComparisonRowResponse]


def to_comparison_row(item: SupervisoryComparison) -> SupervisoryComparisonRowResponse:
    return SupervisoryComparisonRowResponse(
        bank_code=f"EBA-{item.lei}",
        name=item.name,
        country=item.country,
        eba_start=round(item.eba_start, 2),
        eba_minimum=round(item.eba_minimum, 2),
        eba_depletion=round(item.eba_depletion, 2),
        our_start=round(item.our_start, 2),
        our_minimum=round(item.our_minimum, 2),
        our_depletion=round(item.our_depletion, 2),
        gap=round(item.gap, 2),
        main_driver=None if item.main_driver is None else SHOCK_LABELS[item.main_driver],
        reason=gap_reason(item),
    )

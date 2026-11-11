"""Les échanges de l'administration du stress testing (ADM-05)."""

from collections.abc import Mapping
from datetime import datetime

from pydantic import Field

from app.domain.bank_panel import BASE_YEAR, BankType, IndicatorCode, indicator_label
from app.domain.stress_guide import INDICATOR_GUIDES, ThresholdBasis, scenario_rationale
from app.schemas.banks import CamelModel
from app.schemas.stress_tests import ShockResponse, to_scenario_response
from app.services.stress_admin_service import ManagedScenario, ManagedThreshold

RATIO_LIMIT = 1.0
CONVENTIONAL_SECTOR = "CONVENTIONAL-SECTOR"
ISLAMIC_SECTOR = "ISLAMIC-SECTOR"


class ManagedScenarioResponse(CamelModel):
    code: str
    kind: str = Field(description="PREDEFINED, HISTORICAL ou SHARED")
    name: str
    description: str
    horizon: int
    years: list[int] = Field(description="L'année de chaque écart (EXT-70)")
    shocks: list[ShockResponse]
    is_archived: bool
    rationale: str = Field(description="D'où viennent les valeurs du scénario (EXT-71)")


class ScenarioStatusRequest(CamelModel):
    is_archived: bool


class ThresholdResponse(CamelModel):
    code: IndicatorCode
    label: str
    orange: float
    red: float
    default_orange: float
    default_red: float
    is_low_bad: bool = Field(description="Vrai si l'indicateur se dégrade en baissant")
    changed_at: datetime | None
    basis: ThresholdBasis = Field(
        description="REGULATORY : une règle de la BCT ; READING_MARK : un repère de lecture"
    )
    basis_text: str = Field(description="D'où viennent ces seuils, en une ou deux phrases (EXT-71)")
    source_name: str | None
    source_url: str | None
    base_year: int = Field(description="L'année des valeurs de départ ci-dessous")
    conventional_value: float | None = Field(
        description="Les banques conventionnelles tunisiennes au départ (calculé d'après la BCT)"
    )
    islamic_value: float | None = Field(
        description="Les banques islamiques tunisiennes au départ (publié par la BCT)"
    )


class ThresholdRequest(CamelModel):
    orange: float = Field(gt=-RATIO_LIMIT, lt=RATIO_LIMIT)
    red: float = Field(gt=-RATIO_LIMIT, lt=RATIO_LIMIT)


def _label(code: IndicatorCode) -> str:
    """Un même seuil pour les deux types de banques : les deux noms, s'ils diffèrent."""
    conventional = indicator_label(code, BankType.CONVENTIONAL)
    islamic = indicator_label(code, BankType.ISLAMIC)
    return conventional if conventional == islamic else f"{conventional} / {islamic}"


def to_managed_scenario(item: ManagedScenario) -> ManagedScenarioResponse:
    listed = to_scenario_response(item.kind, item.scenario)
    return ManagedScenarioResponse(
        **listed.model_dump(by_alias=False),
        is_archived=item.is_archived,
        rationale=scenario_rationale(item.kind, item.scenario.code),
    )


def to_threshold_response(
    item: ManagedThreshold, starting_values: Mapping[str, Mapping[IndicatorCode, float]]
) -> ThresholdResponse:
    """Un seuil, d'où il vient, et ce que valaient les deux groupes de banques au départ."""
    guide = INDICATOR_GUIDES[item.code]
    return ThresholdResponse(
        code=item.code,
        label=_label(item.code),
        orange=item.threshold.orange,
        red=item.threshold.red,
        default_orange=item.default.orange,
        default_red=item.default.red,
        is_low_bad=item.threshold.is_low_bad,
        changed_at=item.changed_at,
        basis=guide.basis,
        basis_text=guide.basis_text,
        source_name=None if guide.source is None else guide.source.name,
        source_url=None if guide.source is None else guide.source.url,
        base_year=BASE_YEAR,
        conventional_value=starting_values.get(CONVENTIONAL_SECTOR, {}).get(item.code),
        islamic_value=starting_values.get(ISLAMIC_SECTOR, {}).get(item.code),
    )

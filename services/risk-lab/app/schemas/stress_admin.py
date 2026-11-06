"""Les échanges de l'administration du stress testing (ADM-05)."""

from datetime import datetime

from pydantic import Field

from app.domain.bank_panel import BankType, IndicatorCode, indicator_label
from app.schemas.banks import CamelModel
from app.schemas.stress_tests import ShockResponse, to_scenario_response
from app.services.stress_admin_service import ManagedScenario, ManagedThreshold

RATIO_LIMIT = 1.0


class ManagedScenarioResponse(CamelModel):
    code: str
    kind: str = Field(description="PREDEFINED, HISTORICAL ou SHARED")
    name: str
    description: str
    horizon: int
    shocks: list[ShockResponse]
    is_archived: bool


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
        **listed.model_dump(by_alias=False), is_archived=item.is_archived
    )


def to_threshold_response(item: ManagedThreshold) -> ThresholdResponse:
    return ThresholdResponse(
        code=item.code,
        label=_label(item.code),
        orange=item.threshold.orange,
        red=item.threshold.red,
        default_orange=item.default.orange,
        default_red=item.default.red,
        is_low_bad=item.threshold.is_low_bad,
        changed_at=item.changed_at,
    )

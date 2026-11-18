"""Les liens entre variables (EXT-166 à EXT-168, ADR-095 D3)."""

from pydantic import Field

from app.domain.stress_scenarios import MAX_HORIZON_YEARS, SHOCK_LABELS, ShockVariable
from app.domain.variable_links import Link, LinkForm
from app.schemas.banks import CamelModel
from app.schemas.stress_tests import ShockInput


class VariableLinkResponse(CamelModel):
    source: ShockVariable
    source_label: str
    target: ShockVariable
    target_label: str
    form: LinkForm = Field(
        description="CHANGE_TO_FLOW : la variation annuelle de la cause fait la conséquence de "
        "l'année ; FLOW_TO_LEVEL_CHANGE : la cause fait varier le niveau de la conséquence ; "
        "LEVEL_TO_LEVEL : un niveau suit l'autre"
    )
    lag: int = Field(description="En années : 1, la cause agit l'année suivante")
    coefficient: float
    t_value: float = Field(description="t de Student : significatif à 5 % au-delà de 2")
    r_squared: float
    observations: int = Field(description="Nombre d'années de l'estimation")
    first_year: int
    last_year: int
    country: str
    data_source: str
    is_retained: bool = Field(
        description="Significative et du signe attendu : le modèle s'en sert pour déduire"
    )
    reading: str


def to_link_response(link: Link) -> VariableLinkResponse:
    return VariableLinkResponse(
        source=link.source,
        source_label=SHOCK_LABELS[link.source],
        target=link.target,
        target_label=SHOCK_LABELS[link.target],
        form=link.form,
        lag=link.lag,
        coefficient=round(link.coefficient, 4),
        t_value=round(link.t_value, 2),
        r_squared=round(link.r_squared, 3),
        observations=link.observations,
        first_year=link.first_year,
        last_year=link.last_year,
        country=link.country,
        data_source=link.data_source,
        is_retained=link.is_retained,
        reading=link.reading,
    )


class DeriveRequest(CamelModel):
    horizon: int = Field(ge=1, le=MAX_HORIZON_YEARS)
    shocks: list[ShockInput] = Field(max_length=len(ShockVariable))
    locked: list[ShockVariable] = Field(
        default_factory=list,
        description="Les variables que l'auteur fixe lui-même : le modèle ne les déduit pas",
    )


class DerivedShockResponse(CamelModel):
    variable: ShockVariable
    label: str
    values: list[float]


class DerivedScenarioResponse(CamelModel):
    shocks: list[DerivedShockResponse]
    derived_variables: list[ShockVariable] = Field(
        description="Les variables que le modèle a déduites (EXT-167)"
    )

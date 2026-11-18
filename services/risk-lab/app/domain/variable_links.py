"""Les liens entre les variables d'un scénario (EXT-166, EXT-167, ADR-095 D3).

Quand une variable bouge, celles qui en dépendent suivent, selon des relations estimées sur les
séries publiées (`app/ml/variable_links.py`). Une relation n'est retenue que si elle est
significative (|t| ≥ 2) et de signe attendu : un choc plus dur ne doit jamais rendre une banque
plus solide. Une variable verrouillée garde la valeur de l'auteur du scénario ; une variable
déduite prend celle du modèle (F-ST-28).
"""

from dataclasses import dataclass
from enum import StrEnum

from app.domain.stress_scenarios import Scenario, ShockVariable

# Une relation est retenue au seuil de 5 % : |t| d'au moins 2
SIGNIFICANCE_T = 2.0
DECIMALS = 2


class LinkForm(StrEnum):
    """Comment la cause pousse la conséquence, année par année."""

    # La variation annuelle de la cause (tourisme, change, en %) fait la croissance de l'année
    CHANGE_TO_FLOW = "CHANGE_TO_FLOW"
    # Un écart de croissance fait varier le niveau du chômage (loi d'Okun)
    FLOW_TO_LEVEL_CHANGE = "FLOW_TO_LEVEL_CHANGE"
    # Un niveau en suit un autre (le taux suit l'inflation)
    LEVEL_TO_LEVEL = "LEVEL_TO_LEVEL"


@dataclass(frozen=True)
class Link:
    source: ShockVariable
    target: ShockVariable
    form: LinkForm
    lag: int
    coefficient: float
    t_value: float
    r_squared: float
    observations: int
    first_year: int
    last_year: int
    country: str
    data_source: str
    # Le signe qu'une relation doit avoir pour être retenue : +1, -1
    expected_sign: int
    # Ce que dit la relation, en clair, ou pourquoi elle n'est pas retenue
    reading: str

    @property
    def is_retained(self) -> bool:
        return abs(self.t_value) >= SIGNIFICANCE_T and (self.coefficient * self.expected_sign > 0)


# L'ordre où les conséquences se calculent : une conséquence peut causer la suivante
DERIVATION_ORDER = (ShockVariable.GDP_GROWTH, ShockVariable.UNEMPLOYMENT, ShockVariable.POLICY_RATE)


def _yearly_change(path: list[float], year: int) -> float:
    """La variation d'un écart en niveau dans l'année (l'écart part de zéro)."""
    previous = path[year - 1] if year > 0 else 0.0
    return path[year] - previous


def _derived_path(
    target: ShockVariable, links: list[Link], paths: dict[ShockVariable, list[float]], horizon: int
) -> list[float] | None:
    """F-ST-28 : la trajectoire déduite d'une conséquence, ou rien si aucune cause ne bouge."""
    active = [link for link in links if link.target is target and link.source in paths]
    if not active:
        return None
    # Une conséquence en niveau (le chômage) cumule ses variations ; les autres non
    is_cumulative = any(link.form is LinkForm.FLOW_TO_LEVEL_CHANGE for link in active)
    values: list[float] = []
    for year in range(horizon):
        value = values[year - 1] if is_cumulative and year > 0 else 0.0
        for link in active:
            source = paths[link.source]
            at = year - link.lag
            if at < 0:
                continue
            if link.form is LinkForm.CHANGE_TO_FLOW:
                value += link.coefficient * _yearly_change(source, at)
            else:
                value += link.coefficient * source[at]
        values.append(round(value, DECIMALS))
    return values


def derive(
    scenario: Scenario, links: list[Link], locked: frozenset[ShockVariable]
) -> tuple[Scenario, set[ShockVariable]]:
    """Le scénario complété par ses liens, et les variables que le modèle a déduites.

    Une variable verrouillée garde sa valeur ; une autre, si une de ses causes bouge, est
    remplacée par la valeur que donnent les relations retenues.
    """
    retained = [link for link in links if link.is_retained]
    horizon = scenario.horizon
    paths = {
        variable: [scenario.value(variable, year) for year in range(horizon)]
        for variable in scenario.shocks
    }
    derived: set[ShockVariable] = set()
    for target in DERIVATION_ORDER:
        if target in locked:
            continue
        path = _derived_path(target, retained, paths, horizon)
        if path is not None:
            paths[target] = path
            derived.add(target)
    return (
        Scenario(
            code=scenario.code,
            name=scenario.name,
            description=scenario.description,
            shocks={variable: tuple(values) for variable, values in paths.items()},
            horizon=horizon,
        ),
        derived,
    )

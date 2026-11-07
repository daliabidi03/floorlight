"""Marges par segment et simulation « et si » (ACT-02, ADR-038 D5)."""

from dataclasses import dataclass
from enum import StrEnum
from typing import cast
from uuid import UUID

import pandas as pd

from app.domain.margins import MarginLine, paid_claims
from app.domain.pricing import FloatArray, coverage_factor
from app.ml.pricing_models import Algorithm, split_policies
from app.services.insurance_data import load_policies
from app.services.pricing_service import PricingService, fitted_model
from floorlight_auth import AuthenticatedUser


class Segment(StrEnum):
    AREA = "AREA"
    FUEL = "FUEL"
    DRIVER_AGE = "DRIVER_AGE"
    BONUS_MALUS = "BONUS_MALUS"
    VEHICLE_AGE = "VEHICLE_AGE"
    REGION = "REGION"


SEGMENT_LABELS = {
    Segment.AREA: "Zone",
    Segment.FUEL: "Carburant",
    Segment.DRIVER_AGE: "Âge du conducteur",
    Segment.BONUS_MALUS: "Bonus-malus",
    Segment.VEHICLE_AGE: "Âge du véhicule",
    Segment.REGION: "Région",
}
BANDS = {
    Segment.DRIVER_AGE: (
        "driver_age",
        [17, 25, 40, 60, 200],
        ["18-25", "26-40", "41-60", "61 et +"],
    ),
    Segment.BONUS_MALUS: (
        "bonus_malus",
        [0, 50, 75, 100, 400],
        ["50", "51-75", "76-100", "101 et +"],
    ),
    Segment.VEHICLE_AGE: ("vehicle_age", [-1, 2, 7, 15, 200], ["0-2", "3-7", "8-15", "16 et +"]),
}
COLUMNS = {Segment.AREA: "area", Segment.FUEL: "fuel", Segment.REGION: "region"}


@dataclass(frozen=True)
class SegmentMargin:
    value: str
    current: MarginLine
    simulated: MarginLine


@dataclass(frozen=True)
class MarginReport:
    product_name: str
    model_name: str
    currency: str
    current_deductible: float
    current: MarginLine
    simulated: MarginLine
    segments: list[SegmentMargin]


def worst_first(segments: list[SegmentMargin]) -> list[SegmentMargin]:
    """Les sinistres observés d'abord : le ratio attendu est le même partout, par construction."""
    return sorted(segments, key=lambda item: -item.current.observed_ratio)


def segment_values(contracts: pd.DataFrame, segment: Segment) -> pd.Series:
    if segment in COLUMNS:
        return contracts[COLUMNS[segment]].astype(str)
    column, edges, labels = BANDS[segment]
    return pd.cut(contracts[column], bins=edges, labels=labels).astype(str)


def _line(
    exposure: FloatArray,
    premiums: FloatArray,
    claims: FloatArray,
    observed: FloatArray,
) -> MarginLine:
    return MarginLine(
        exposure=float(exposure.sum()),
        premiums=float(premiums.sum()),
        expected_claims=float(claims.sum()),
        observed_claims=float(observed.sum()),
    )


class MarginService:
    def __init__(self, pricing: PricingService) -> None:
        self.pricing = pricing

    def report(
        self,
        author: AuthenticatedUser,
        model_id: UUID,
        product_id: UUID,
        segment: Segment,
        rate_change: float,
        new_deductible: float | None,
    ) -> MarginReport:
        """Sur les contrats mis de côté : le tarif ne les a jamais vus."""
        stored = self.pricing.model(author, model_id)
        product = self.pricing.priceable(author, product_id)
        content = stored["content"]
        model = fitted_model(
            Algorithm(stored["algorithm"]), tuple(content["variables"]), content["seed"]
        )
        train, test = split_policies(load_policies(), content["seed"])
        terms = product.terms
        limit = None if terms.coverage_limit is None else float(terms.coverage_limit)
        deductible = float(terms.deductible)
        simulated_deductible = deductible if new_deductible is None else new_deductible
        claimed = train[train["claim_count"] > 0]
        costs = (claimed["claim_amount"] / claimed["claim_count"]).to_numpy()
        weights = claimed["claim_count"].to_numpy(dtype=float)
        share = coverage_factor(costs, weights, deductible, limit)
        simulated_share = coverage_factor(costs, weights, simulated_deductible, limit)
        loading = 1 - float(terms.expense_loading) - float(terms.profit_loading)
        exposure = test["exposure"].to_numpy()
        pure = model.predict_premium(test) * exposure
        premiums = pure * share / loading
        amounts = test["claim_amount"].to_numpy()
        counts = test["claim_count"].to_numpy(dtype=float)
        columns = {
            "exposure": exposure,
            "premiums": premiums,
            "claims": pure * share,
            "observed": paid_claims(amounts, counts, deductible, limit),
            "new_premiums": premiums * (1 + rate_change),
            "new_claims": pure * simulated_share,
            "new_observed": paid_claims(amounts, counts, simulated_deductible, limit),
        }
        table = pd.DataFrame(columns)
        table["segment"] = segment_values(test, segment).to_numpy()

        def lines(rows: pd.DataFrame) -> tuple[MarginLine, MarginLine]:
            exposure_of = cast("FloatArray", rows["exposure"].to_numpy())
            return (
                _line(
                    exposure_of,
                    rows["premiums"].to_numpy(),
                    rows["claims"].to_numpy(),
                    rows["observed"].to_numpy(),
                ),
                _line(
                    exposure_of,
                    rows["new_premiums"].to_numpy(),
                    rows["new_claims"].to_numpy(),
                    rows["new_observed"].to_numpy(),
                ),
            )

        current, simulated = lines(table)
        segments = [
            SegmentMargin(str(value), *lines(rows))
            for value, rows in table.groupby("segment", sort=True, observed=True)
        ]
        return MarginReport(
            product_name=terms.name,
            model_name=stored["name"],
            currency=terms.currency,
            current_deductible=deductible,
            current=current,
            simulated=simulated,
            segments=worst_first(segments),
        )

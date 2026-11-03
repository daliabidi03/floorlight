"""Un scénario en JSON (colonne `definition` de `market_scenarios`, fichier des scénarios livrés,
copie gardée dans chaque partie) : écrit et relu d'un bloc, vérifié par le domaine à la lecture."""

from decimal import Decimal
from typing import Any

from app.domain.instrument import AssetClass
from app.domain.scenarios.definition import (
    AssetMove,
    Objective,
    ObjectiveKind,
    Phase,
    Scenario,
    ScenarioAsset,
)


def scenario_to_json(scenario: Scenario) -> dict[str, Any]:
    return {
        "code": scenario.code,
        "title": scenario.title,
        "summary": scenario.summary,
        "context": scenario.context,
        "inspiration": scenario.inspiration,
        "lesson": scenario.lesson,
        "capital": str(scenario.capital),
        "assets": [
            {"code": asset.code, "name": asset.name, "assetClass": asset.asset_class.value}
            for asset in scenario.assets
        ],
        "allocation": dict(scenario.allocation),
        "objective": {
            "kind": scenario.objective.kind.value,
            "threshold": scenario.objective.threshold,
        },
        "phases": [
            {
                "sessions": phase.sessions,
                "title": phase.title,
                "headline": phase.headline,
                "liquidityFactor": phase.liquidity_factor,
                "moves": {
                    code: {"totalReturn": move.total_return, "volatility": move.volatility}
                    for code, move in phase.moves.items()
                },
            }
            for phase in scenario.phases
        ],
    }


def scenario_from_json(data: dict[str, Any]) -> Scenario:
    """Lève `ValueError` (bornes du domaine) ou `KeyError` (champ absent) si le JSON est faux."""
    return Scenario(
        code=data["code"],
        title=data["title"],
        summary=data["summary"],
        context=data["context"],
        inspiration=data["inspiration"],
        lesson=data["lesson"],
        capital=Decimal(data["capital"]),
        assets=tuple(
            ScenarioAsset(item["code"], item["name"], AssetClass(item["assetClass"]))
            for item in data["assets"]
        ),
        allocation={code: float(weight) for code, weight in data["allocation"].items()},
        phases=tuple(
            Phase(
                sessions=int(item["sessions"]),
                title=item["title"],
                headline=item["headline"],
                liquidity_factor=float(item.get("liquidityFactor", 1.0)),
                moves={
                    code: AssetMove(float(move["totalReturn"]), float(move["volatility"]))
                    for code, move in item["moves"].items()
                },
            )
            for item in data["phases"]
        ),
        objective=Objective(
            ObjectiveKind(data["objective"]["kind"]),
            None
            if data["objective"].get("threshold") is None
            else float(data["objective"]["threshold"]),
        ),
    )

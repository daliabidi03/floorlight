"""La fiche du modèle et les limites d'un entraînement de l'agent (EXT-148)."""

from typing import Any

from app.schemas.trading_agent import limits_of, model_card

RUN: dict[str, Any] = {
    "symbol": "KO",
    "algorithm": "PPO",
    "seed": 20261106,
    "training_steps": 40000,
    "train_first_day": "2021-01-04",
    "train_last_day": "2025-11-14",
    "test_first_day": "2025-11-17",
    "test_last_day": "2026-11-16",
    "average_cost_ratio": 0.00042,
    "sources": [{"name": "Yahoo Finance"}],
    "is_synthetic": False,
    "uses_sentiment": True,
    "model_run_id": "a1b2c3",
}


def _facts(content: dict[str, Any]) -> dict[str, str]:
    return {fact.label: fact.value for fact in model_card(content)}


def test_the_card_says_method_data_split_reward_and_costs_of_this_run() -> None:
    facts = _facts(RUN)

    # Un nombre écrit à la française, milliers séparés (EXT-241, partie D) ; la graine reste un code
    assert "PPO" in facts["Méthode"] and "40\u202f000 pas" in facts["Méthode"]
    assert "graine 20261106" in facts["Méthode"]
    assert facts["Données"] == "cours quotidiens de KO : Yahoo Finance"
    assert facts["Entraînement"] == "du 04/01/2021 au 14/11/2025"
    assert facts["Test"].startswith("du 17/11/2025 au 16/11/2026 : les 252 dernières")
    assert "λ = 1" in facts["Récompense"]
    # 0,00042 = 0,042 % par changement de position
    assert "0,042" in facts["Coûts"]
    assert "le RSI sur 14 séances" in facts["Ce que l'agent voit"]
    assert facts["Version"] == "a1b2c3"


def test_an_older_run_says_its_version_was_not_recorded() -> None:
    older = {key: value for key, value in RUN.items() if key != "model_run_id"}

    assert _facts(older)["Version"].startswith("non enregistrée")


def test_the_limits_name_the_single_seed_and_the_synthetic_history() -> None:
    assert len(limits_of(RUN)) == 4
    synthetic = limits_of({**RUN, "is_synthetic": True, "uses_sentiment": False})

    assert any("synthétique" in limit for limit in synthetic)
    assert any("actualités a été écarté" in limit for limit in synthetic)
    assert any("Une seule graine" in limit for limit in synthetic)

"""Le rapport PDF d'un stress test (ST-RES-01, EXT-72) : détaillé, en vraies années, sourcé."""

import json
from dataclasses import asdict
from datetime import UTC, datetime
from io import BytesIO
from typing import Any

from pypdf import PdfReader

from app.domain.stress_scenarios import RECESSION
from app.ml.reference_satellite import reference_sensitivity
from app.services.bank_catalogue import load_catalogue
from app.services.stress_report import render_stress_report
from app.services.stress_test_service import build_run

GENERATED_AT = datetime(2026, 11, 11, 15, 32, tzinfo=UTC)


def indicator(
    code: str, label: str, start: float, values: list[float], zones: list[str]
) -> dict[str, Any]:
    return {"code": code, "label": label, "start": start, "values": values, "zones": zones}


def stressed_bank(absorbed: float, breach: int | None = 1) -> dict[str, Any]:
    return {
        "bank_code": "ISLAMIC-SECTOR",
        "bank_name": "Banques islamiques tunisiennes (3)",
        "bank_type": "ISLAMIC",
        "origin": "REPORTED",
        "indicators": [
            indicator(
                "SOLVENCY_RATIO",
                "Ratio de solvabilité",
                0.134,
                [0.097, 0.088, 0.086],
                ["RED", "RED", "RED"],
            ),
            indicator(
                "NPL_RATIO",
                "Financements non performants",
                0.067,
                [0.08, 0.09, 0.095],
                ["GREEN", "GREEN", "GREEN"],
            ),
        ],
        "credit_losses": 79.0,
        "market_losses": 228.0,
        "revenue_losses": 18.0,
        "absorbed_by_depositors": absorbed,
        "equity_impact": -312.0,
        "capital_need": 119.0,
        "resilience_score": 0.0,
        "years_before_breach": breach,
        "worst_zone": "RED",
    }


def stored_run(absorbed: float = 13.0, **overrides: Any) -> dict[str, Any]:
    run: dict[str, Any] = {
        "id": "8f0b6c1e-5d1a-4f5e-9a51-0c9a4c2f6f10",
        "scenario_code": "RECESSION+RATE_SHOCK",
        "scenario_name": "Chocs simultanés",
        "scenario_description": "Récession & hausse des taux",
        "horizon": 3,
        "shocks": [
            {"variable": "GDP_GROWTH", "label": "Croissance du PIB", "values": [-4.0, -2.0, 0.0]},
            {"variable": "POLICY_RATE", "label": "Taux d'intérêt", "values": [3.0, 3.0, 2.0]},
            {
                "variable": "EQUITY_MARKET",
                "label": "Marchés financiers",
                "values": [-30.0, -25.0, -15.0],
            },
        ],
        "banks": [stressed_bank(absorbed)],
        "computed_at": "2026-11-11T09:00:00+00:00",
        "gdp_sensitivity": -0.009,
        "unemployment_sensitivity": 0.075,
        "rate_sensitivity": 0.0,
        "base_year": 2024,
    }
    run.update(overrides)
    return run


def report_text(run: dict[str, Any]) -> str:
    reader = PdfReader(BytesIO(render_stress_report(run, GENERATED_AT)))
    text = " ".join(page.extract_text() for page in reader.pages)
    return text.replace("\n", " ").replace("\u00a0", " ")


def test_the_report_says_the_scenario_the_figures_and_that_it_is_a_simulation() -> None:
    text = report_text(stored_run())

    assert "Chocs simultanés" in text
    assert "Récession & hausse des taux" in text
    assert "Simulation éducative" in text
    assert "13,4" in text
    assert "8,6" in text
    assert "Rouge" in text
    assert "Absorbé par les dépôts participatifs" in text
    assert "Banque centrale de Tunisie" in text


def test_the_report_answers_every_question_of_the_guide() -> None:
    text = report_text(stored_run())

    for section in (
        "1. Synthèse",
        "2. Pourquoi un stress test, et le calcul",
        "3. Le scénario",
        "4. Les résultats, banque par banque",
        "6. Ce qui explique la baisse",
        "7. Les indicateurs et leurs seuils",
        "8. Les données, les sources et les banques",
        "9. Notre modèle face à l'EBA",
        "10. Les modèles et les hypothèses",
        "11. Les limites",
        "12. Lexique",
    ):
        assert section in text
    # Pourquoi, le calcul, d'où viennent les valeurs du scénario (les deux composants)
    assert "Pourquoi un stress test ?" in text
    assert "Canaux de perte" in text
    assert "Réserve fédérale" in text and "récession sévère" in text
    # Les seuils et leur origine, les sources et leurs sites, les banques réelles réunies
    assert "circulaire 2018-06" in text
    assert "www.fdic.gov" in text
    assert "Banque Zitouna" in text
    # Les modèles : leur base, leur test et ce que ce calcul a utilisé
    assert "400 banques américaines" in text
    assert "7,5 %" in text
    assert "Duration modifiée des titres" in text


def test_the_report_uses_the_real_years() -> None:
    text = report_text(stored_run())

    assert "2025" in text and "2026" in text and "2027" in text
    assert "sous le minimum en 2025" in text
    assert "Année 1" not in text


def test_a_conventional_bank_has_no_depositor_line() -> None:
    assert "Absorbé par les dépôts participatifs" not in report_text(stored_run(absorbed=0.0))


def test_a_run_saved_before_the_years_still_starts_from_2024() -> None:
    run = stored_run()
    del run["base_year"]

    assert "Solvabilité fin 2024" in report_text(run)


def test_a_complete_study_adds_what_a_supervisor_looks_at() -> None:
    # EXT-141 : niveaux, point de rupture, tornade, Vasicek, liquidité, pairs, exemple chiffré
    banks = [bank for bank in load_catalogue().banks if bank.code.endswith("SECTOR")]
    run = build_run(banks, RECESSION, reference_sensitivity(), GENERATED_AT)
    content = json.loads(json.dumps(asdict(run), default=str))

    text = report_text(content)

    assert "5. Ce qu'un superviseur regarde" in text
    for heading in (
        "Les trois niveaux de sévérité",
        "Le point de rupture",
        "tornade",
        "Vasicek",
        "La liquidité sous stress",
        "EBA 2025",
        "un exemple chiffré",
    ):
        assert heading in text
    assert "252,8" in text
    assert "récupéré le 2026-10-31" in text


def test_an_older_run_has_no_supervisor_part() -> None:
    # Le sommaire nomme la partie ; un test d'avant le 17/11/2026 n'en a pas le contenu
    assert "Les trois niveaux de sévérité" not in report_text(stored_run())


def test_the_full_report_explains_sources_validates_and_defines_its_terms() -> None:
    # EXT-178 : une vraie banque cotée, jouée sous la récession
    bank = load_catalogue().find("TN-BNA")
    assert bank is not None
    run = json.loads(
        json.dumps(
            asdict(build_run([bank], RECESSION, reference_sensitivity(), GENERATED_AT)),
            default=str,
        )
    )

    text = report_text(run)

    # Ce qui explique la baisse : la part de chaque choc
    assert "de la baisse de solvabilité" in text
    # D'où viennent ses chiffres : les états financiers publiés au CMF
    assert "Cotée à la Bourse de Tunis" in text
    assert "États financiers au 31 décembre 2024" in text
    # La validation face à l'EBA, dite telle quelle
    assert "notre chaîne retrouve la baisse de l'EBA" in text
    # Le recalage sur les expositions, avant et après, jugé hors échantillon (F-ST-32)
    assert "Recalée sur les expositions publiées" in text
    assert "Un pays à la fois" in text
    # Le lexique, avec le repère de chaque terme
    assert "Ratio CET1" in text
    assert "Critique" in text


def test_a_bank_of_the_eba_is_reported_in_euros() -> None:
    bank = load_catalogue().international[0]
    run = json.loads(
        json.dumps(
            asdict(build_run([bank], RECESSION, reference_sensitivity(), GENERATED_AT)),
            default=str,
        )
    )

    text = report_text(run)

    assert "M EUR" in text
    assert "Stress test européen 2025" in text

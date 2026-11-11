"""Le rapport PDF d'un stress test (ST-RES-01)."""

from datetime import UTC, datetime
from io import BytesIO
from typing import Any

from pypdf import PdfReader

from app.services.stress_report import render_stress_report

GENERATED_AT = datetime(2026, 11, 6, 15, 32, tzinfo=UTC)


def stressed_bank(absorbed: float) -> dict[str, Any]:
    return {
        "bank_name": "Banques islamiques tunisiennes (3)",
        "origin": "REPORTED",
        "indicators": [
            {
                "label": "Ratio de solvabilité",
                "start": 0.134,
                "values": [0.097, 0.088, 0.086],
                "zones": ["RED", "RED", "RED"],
            }
        ],
        "credit_losses": 79.0,
        "market_losses": 228.0,
        "revenue_losses": 18.0,
        "absorbed_by_depositors": absorbed,
        "capital_need": 119.0,
        "resilience_score": 0.0,
        "years_before_breach": 1,
    }


def report_text(absorbed: float) -> str:
    run = {
        "scenario_name": "Chocs simultanés",
        "scenario_description": "Récession & hausse des taux",
        "horizon": 3,
        "banks": [stressed_bank(absorbed)],
    }
    reader = PdfReader(BytesIO(render_stress_report(run, GENERATED_AT)))
    return " ".join(page.extract_text() for page in reader.pages).replace("\n", " ")


def test_the_report_says_the_scenario_the_figures_and_that_it_is_a_simulation() -> None:
    text = report_text(absorbed=13.0)

    assert "Stress test : Chocs simultanés" in text
    assert "Récession & hausse des taux" in text
    assert "Simulation éducative" in text
    assert "13,4" in text
    assert "8,6" in text
    assert "Rouge" in text
    assert "absorbent 13" in text
    assert "Banque centrale de Tunisie" in text
    # Les vraies années (EXT-70) : 2024 au départ, puis 2025 à 2027 ; rupture la première année
    assert "2025" in text and "2027" in text
    assert "sous le minimum en 2025" in text
    assert "Année 1" not in text


def test_a_conventional_bank_has_no_depositor_sentence() -> None:
    assert "absorbent" not in report_text(absorbed=0.0)

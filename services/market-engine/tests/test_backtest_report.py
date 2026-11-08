"""Rapport PDF d'un backtest (UI-09, ADR-021 D10) : un exemple calculé à la main, sans base."""

from dataclasses import replace
from datetime import UTC, datetime
from decimal import Decimal
from io import BytesIO
from uuid import uuid4

import pytest
from pypdf import PdfReader

from app.domain.backtest.engine import run_strategy
from app.domain.backtest.library import find_template
from app.domain.backtest.metrics import compute_metrics
from app.services.backtest_report import MEASURES, Better, best_index, render_backtest_report
from app.services.backtest_repository import StoredBacktest, StoredStrategy
from app.services.data_source_repository import DataSource
from tests.domain.backtest.bars import closing_bars, costs

CAPITAL = Decimal(1000)
GENERATED_AT = datetime(2026, 10, 31, 9, 30, tzinfo=UTC)
SOURCE = DataSource(
    code="YAHOO_FINANCE",
    name="Yahoo Finance (graphique journalier)",
    kind="DATASET",
    url=None,
    licence="Usage personnel et pédagogique",
    retrieved_at=datetime(2026, 10, 26, tzinfo=UTC),
)


def stored_strategy(key: str, template_id: str, closes: list[float]) -> StoredStrategy:
    template = find_template(template_id)
    assert template is not None
    rules = template.build({})
    # Sans fourchette ni frais : les montants se suivent à la main
    run = run_strategy(closing_bars(closes), 0, rules, CAPITAL, costs("0", "0"))
    return StoredStrategy(
        key=key,
        name=template.name,
        template_id=template.id,
        parameters={},
        rules=rules,
        metrics=compute_metrics(CAPITAL, run),
        equity=run.equity,
        trades=run.trades,
    )


def report_words(closes: list[float]) -> str:
    strategies = (
        stored_strategy("s1", "buy-and-hold", closes),
        stored_strategy("s2", "momentum", closes),
    )
    backtest = StoredBacktest(
        id=uuid4(),
        owner_id=uuid4(),
        job_id=uuid4(),
        name="KO, trois séances",
        symbol="KO",
        currency="USD",
        first_day=strategies[0].equity[0].day,
        last_day=strategies[0].equity[-1].day,
        initial_capital=CAPITAL,
        sources=(SOURCE.code,),
        is_synthetic=False,
        execution_model_version="1.0.0",
        execution_parameters_version=3,
        strategies=strategies,
        created_at=GENERATED_AT,
    )
    reader = PdfReader(BytesIO(render_backtest_report(backtest, [SOURCE], GENERATED_AT)))
    return " ".join(" ".join(page.extract_text() for page in reader.pages).split())


def test_the_report_writes_the_hand_computed_figures_in_french() -> None:
    # Décision à la clôture de la séance 1 (100), achat à l'ouverture de la séance 2 (100) :
    # 1 000 / 100 = 10 actions ; 10 actions à la clôture finale de 110 = 1 100,00 USD, soit +10,0 %.
    # Le momentum n'a pas assez de séances pour décider : il reste en liquidités (0,0 %).
    words = report_words([100, 100, 110])

    assert "capital de départ 1 000,00 USD · historique réel" in words
    assert (
        "Sources : Yahoo Finance (graphique journalier) — Usage personnel et pédagogique, "
        "récupéré le 26/10/2026"
    ) in words
    assert "modèle d'exécution 1.0.0, paramètres version 3" in words
    assert "Valeur finale 1 100,00 USD 1 000,00 USD" in words
    assert "Rendement +10,0 % 0,0 %" in words
    # Aucune baisse : 0,0 %, jamais « -0,0 % »
    assert "Drawdown maximal 0,0 % 0,0 %" in words
    assert "-0,0" not in words
    assert "Transactions 1 0" in words
    assert "Frais payés 0,00 USD 0,00 USD" in words


def test_the_report_explains_each_result_with_computed_sentences() -> None:
    # Momentum resté en liquidités : 0,0 % contre +10,0 % pour l'achat-conservation, 10 points
    words = report_words([100, 100, 110])

    assert "Pourquoi ce résultat" in words
    assert (
        "Momentum finit à +0,0 %, contre +10,0 % pour l'achat-conservation : 10,0 points de moins."
    ) in words
    assert "Aucune position n'a été refermée pendant la période" in words
    assert "Sur le passé seulement : ce n'est pas une promesse pour l'avenir." in words


@pytest.mark.parametrize(
    ("values", "better", "best"),
    [
        ([0.1, 0.3, 0.2], Better.HIGHER, 1),
        ([0.1, 0.3, 0.2], Better.LOWER, 0),
        ([None, 0.3, 0.2], Better.LOWER, 2),
        ([0.3, 0.3, 0.2], Better.HIGHER, None),
        ([0.3, None], Better.HIGHER, None),
        ([1.0, 4.0], Better.NONE, None),
    ],
)
def test_the_best_value_of_a_row_is_unique_and_meaningful(
    values: list[float | None], better: Better, best: int | None
) -> None:
    assert best_index(values, better) == best


def test_two_values_written_alike_are_a_tie() -> None:
    hold = stored_strategy("s1", "buy-and-hold", [100, 100, 110]).metrics
    # 9,9547 et 9,9479 USD s'écrivent tous deux 9,95 USD ; 9,90 et 9,40 se distinguent
    first = replace(hold, fees_paid=Decimal("9.9547"), execution_costs=Decimal("9.90"))
    second = replace(hold, fees_paid=Decimal("9.9479"), execution_costs=Decimal("9.40"))
    measures = {measure.label: measure for measure in MEASURES}

    def best(label: str) -> int | None:
        measure = measures[label]
        return best_index([measure.value_of(first), measure.value_of(second)], measure.better)

    assert best("Frais payés") is None
    assert best("Fourchette et impact") == 1

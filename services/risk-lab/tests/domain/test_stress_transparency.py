"""La page dit d'où viennent les données et comment on arrive au résultat (EXT-137)."""

from app.domain.bank_panel import Bank, IndicatorCode
from app.domain.stress_chain import project
from app.domain.stress_guide import DATA_SOURCES
from app.domain.stress_scenarios import RECESSION
from app.domain.stress_transparency import WHY_ANSWERS, worked_example
from app.ml.reference_satellite import reference_sensitivity
from app.services.bank_catalogue import load_catalogue


def conventional_sector() -> Bank:
    bank = load_catalogue().find("CONVENTIONAL-SECTOR")
    assert bank is not None
    return bank


def test_the_example_goes_from_the_raw_data_to_the_verdict() -> None:
    steps = worked_example(conventional_sector(), reference_sensitivity())

    assert [step.title for step in steps] == [
        "La donnée brute",
        "Le scénario",
        "Les impayés",
        "La perte de crédit",
        "Les fonds propres",
        "Le verdict",
    ]
    assert all(step.formula and step.example for step in steps)


def test_the_example_shows_the_numbers_the_chain_computes() -> None:
    bank = conventional_sector()
    projection = project(bank, RECESSION, reference_sensitivity())
    start = f"{projection.start[IndicatorCode.SOLVENCY_RATIO] * 100:.1f}".replace(".", ",")

    steps = worked_example(bank, reference_sensitivity())

    assert steps[0].example.endswith(f"= {start}{chr(0x202F)}%")
    lowest = min(year.indicators[IndicatorCode.SOLVENCY_RATIO] for year in projection.years)
    assert ("résiste" in steps[-1].example) == (lowest >= 0.10)


def test_every_source_says_its_licence_and_what_is_taken() -> None:
    for source in DATA_SOURCES:
        assert source.licence, source.name
        assert source.taken, source.name
        assert source.url.startswith("https://"), source.name


def test_every_why_cites_its_sources() -> None:
    assert len(WHY_ANSWERS) == 5
    assert all(answer.sources for answer in WHY_ANSWERS)

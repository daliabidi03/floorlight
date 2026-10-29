"""Lecture des fichiers macroéconomiques, sur des extraits des fichiers récupérés le 28/10/2026."""

from pathlib import Path

import pytest

from app.domain.macro import Frequency, MacroIndicatorKind, MacroObservation, Zone
from app.services.macro_sources import (
    BIS_SOURCE,
    ECB_SOURCE,
    MACRO_DATASETS,
    OECD_SOURCE,
    MacroDataset,
    parse_bis,
    parse_dataset,
    parse_ecb,
    parse_oecd,
)

FIXTURES = Path(__file__).parent / "fixtures" / "macro"


# Les cinq zones des fichiers téléchargés ; la Tunisie vient de la BCT, de l'INS et de la Banque
# mondiale, relevées chaque heure (ADR-014 D5)
BIS_ZONES = set(Zone) - {Zone.TUNISIA}


def read(name: str) -> str:
    return (FIXTURES / name).read_text()


def latest(observations: list[MacroObservation], zone: Zone) -> MacroObservation:
    of_zone = [observation for observation in observations if observation.zone is zone]
    return max(of_zone, key=lambda observation: observation.period_end)


def test_bis_policy_rates_cover_the_five_currency_zones_as_decimal_rates() -> None:
    rates = parse_bis(read("bis-policy-rates.csv"), MacroIndicatorKind.POLICY_RATE)

    assert {rate.zone for rate in rates} == BIS_ZONES
    # La zone euro est notée « XM » par la BRI
    assert latest(rates, Zone.EUROZONE) == MacroObservation(
        Zone.EUROZONE,
        MacroIndicatorKind.POLICY_RATE,
        Frequency.MONTHLY,
        "2026-09",
        0.025,
        BIS_SOURCE,
    )
    assert latest(rates, Zone.US).value == 0.03875


def test_bis_inflation_is_the_year_on_year_change() -> None:
    inflation = parse_bis(read("bis-inflation.csv"), MacroIndicatorKind.INFLATION)

    assert len(inflation) == 10
    assert latest(inflation, Zone.UNITED_KINGDOM).value == 0.03086863
    # Le Japon publie un mois plus tard que les autres
    assert latest(inflation, Zone.JAPAN).period == "2026-07"


def test_oecd_unemployment_keeps_the_monthly_figures_when_they_exist() -> None:
    unemployment = parse_oecd(read("oecd-unemployment.csv"), MacroIndicatorKind.UNEMPLOYMENT)

    by_zone = {(o.zone, o.frequency) for o in unemployment}
    assert by_zone == {
        (Zone.US, Frequency.MONTHLY),
        (Zone.UNITED_KINGDOM, Frequency.MONTHLY),
        (Zone.JAPAN, Frequency.MONTHLY),
        # La Suisse ne publie pas de chiffre mensuel à l'OCDE : le trimestriel est gardé
        (Zone.SWITZERLAND, Frequency.QUARTERLY),
    }
    assert latest(unemployment, Zone.SWITZERLAND).value == 0.05032409
    assert latest(unemployment, Zone.US).period == "2026-09"
    assert all(o.source == OECD_SOURCE for o in unemployment)


def test_oecd_gdp_growth_is_quarterly() -> None:
    growth = parse_oecd(read("oecd-gdp-growth.csv"), MacroIndicatorKind.GDP_GROWTH)

    assert len(growth) == 8
    assert latest(growth, Zone.SWITZERLAND).value == 0.02632421
    assert latest(growth, Zone.SWITZERLAND).period == "2026-Q2"


def test_ecb_series_belong_to_the_euro_area() -> None:
    unemployment = parse_ecb(read("ecb-unemployment.csv"), MacroIndicatorKind.UNEMPLOYMENT)
    growth = parse_ecb(read("ecb-gdp-growth.csv"), MacroIndicatorKind.GDP_GROWTH)

    assert [(o.zone, o.period, o.value) for o in unemployment] == [
        (Zone.EUROZONE, "2026-07", 0.065),
        (Zone.EUROZONE, "2026-08", 0.065),
    ]
    assert latest(growth, Zone.EUROZONE) == MacroObservation(
        Zone.EUROZONE,
        MacroIndicatorKind.GDP_GROWTH,
        Frequency.QUARTERLY,
        "2026-Q1",
        # 0,4889328315877739 % publié par la BCE, arrondi à 8 décimales
        0.00488933,
        ECB_SOURCE,
    )


def test_a_row_without_value_is_skipped() -> None:
    header = "FREQ,REF_AREA,TIME_PERIOD,OBS_VALUE\n"

    rates = parse_bis(
        header + "M,US,2026-09,\nM,US,2026-08,3.625\n", MacroIndicatorKind.POLICY_RATE
    )

    assert [rate.period for rate in rates] == ["2026-08"]


def test_a_missing_observation_written_nan_is_skipped() -> None:
    # Fichier de la BRI récupéré le 28/10/2026 : inflation américaine d'octobre 2025 absente
    header = "FREQ,REF_AREA,TIME_PERIOD,OBS_VALUE\n"

    inflation = parse_bis(
        header + "M,US,2025-09,3.022\nM,US,2025-10,NaN\nM,US,2025-11,2.7\n",
        MacroIndicatorKind.INFLATION,
    )

    assert [observation.period for observation in inflation] == ["2025-09", "2025-11"]


def test_an_unknown_area_is_ignored() -> None:
    header = "FREQ,REF_AREA,TIME_PERIOD,OBS_VALUE\n"

    rates = parse_bis(header + "M,TR,2026-09,40.5\n", MacroIndicatorKind.POLICY_RATE)

    assert rates == []


# La BRI couvre les cinq zones ; l'OCDE, les quatre pays ; la BCE, la zone euro.
EXPECTED_ZONES = {
    BIS_SOURCE: BIS_ZONES,
    OECD_SOURCE: BIS_ZONES - {Zone.EUROZONE},
    ECB_SOURCE: {Zone.EUROZONE},
}


@pytest.mark.parametrize("dataset", MACRO_DATASETS, ids=lambda dataset: dataset.file)
def test_every_downloaded_file_has_a_reader_and_covers_its_zones(dataset: MacroDataset) -> None:
    observations = parse_dataset(dataset, read(dataset.file.removeprefix("macro/")))

    assert {observation.zone for observation in observations} == EXPECTED_ZONES[dataset.source]
    assert {observation.kind for observation in observations} == {dataset.kind}

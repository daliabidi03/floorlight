"""Une seule classification sectorielle, les 11 secteurs GICS en français (ADR-016 D3)."""

import pytest

from app.domain.sector_taxonomy import (
    GICS,
    SCHEMES,
    SECTOR_LABELS,
    Sector,
    SectorScheme,
    UnknownSectorError,
    company_sector,
    sector_of,
)


def test_each_of_the_11_sectors_has_its_french_label() -> None:
    assert len(Sector) == 11
    assert set(SECTOR_LABELS) == set(Sector)
    assert SECTOR_LABELS[Sector.CONSUMER_STAPLES] == "Consommation de base"


def test_gics_reaches_every_sector_and_each_list_vocabulary_has_its_table() -> None:
    assert set(GICS.values()) == set(Sector)
    # Floorlight classe lui-même les sociétés que leur liste ne classe pas assez finement
    assert set(SCHEMES) == set(SectorScheme) - {SectorScheme.FLOORLIGHT}


@pytest.mark.parametrize(
    ("scheme", "label", "expected"),
    [
        (SectorScheme.GICS, "Communication", Sector.COMMUNICATION_SERVICES),
        (SectorScheme.MORNINGSTAR, "Consumer Cyclical", Sector.CONSUMER_DISCRETIONARY),
        (SectorScheme.ICB, "Oil, Gas and Coal", Sector.ENERGY),
        (SectorScheme.HANG_SENG, "Properties", Sector.REAL_ESTATE),
        (SectorScheme.BVMT, "Pétrole et gaz", Sector.ENERGY),
    ],
)
def test_a_list_label_maps_to_its_common_sector(
    scheme: SectorScheme, label: str, expected: Sector
) -> None:
    assert sector_of(scheme, label) is expected
    # Espaces autour de l'étiquette, fréquents dans les tableaux de Wikipédia
    assert sector_of(scheme, f" {label} ") is expected


def test_an_unknown_label_stops_the_build_instead_of_being_guessed() -> None:
    with pytest.raises(UnknownSectorError, match="« Gadgets » inconnu du vocabulaire ICB"):
        sector_of(SectorScheme.ICB, "Gadgets")
    # Une étiquette d'un autre vocabulaire n'est pas acceptée par erreur
    with pytest.raises(UnknownSectorError):
        sector_of(SectorScheme.HANG_SENG, "Information Technology")


def test_floorlight_classifies_companies_without_a_fine_enough_source_sector() -> None:
    assert company_sector("2330.TW") is Sector.INFORMATION_TECHNOLOGY
    with pytest.raises(UnknownSectorError, match=r"Aucun secteur attribué à ZZZZ\.T"):
        company_sector("ZZZZ.T")

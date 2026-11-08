"""Ce que le registre dit d'une place, et ce qu'il refuse d'inventer (EXT-25)."""

from app.domain.place_registry import ComponentsStatus, component_list_of, components_status


def test_a_listed_index_has_its_components() -> None:
    assert components_status("CAC 40", 40) is ComponentsStatus.IMPORTED


def test_an_index_without_a_free_list_says_so() -> None:
    assert components_status("Bahrain All Share", 0) is ComponentsStatus.NO_FREE_LIST


def test_a_place_without_a_main_index_says_so() -> None:
    assert components_status(None, 0) is ComponentsStatus.NO_MAIN_INDEX


def test_the_nikkei_points_to_the_topix_core30_list() -> None:
    assert component_list_of("N225") == "TPXC30"
    assert component_list_of("CAC40") == "CAC40"
    assert component_list_of(None) is None

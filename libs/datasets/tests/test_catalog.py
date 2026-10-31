import pytest

from floorlight_datasets.catalog import DATASETS, select


def test_names_and_folders_are_unique() -> None:
    assert len({dataset.name for dataset in DATASETS}) == len(DATASETS)
    assert len({dataset.folder for dataset in DATASETS}) == len(DATASETS)


def test_select_keeps_the_requested_order_and_refuses_unknown_names() -> None:
    assert [dataset.name for dataset in select(["fdic", "fed-h15"])] == ["fdic", "fed-h15"]
    assert len(select(None)) == len(DATASETS)
    with pytest.raises(ValueError, match="fred"):
        select(["fred"])

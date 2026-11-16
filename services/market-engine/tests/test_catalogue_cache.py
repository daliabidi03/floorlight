"""Catalogue actif gardé par version (ADR-016 D11)."""

from app.services.catalogue_cache import ActiveCatalogue, CatalogueCache

EMPTY = ActiveCatalogue([])


def test_the_whole_response_is_built_once_per_catalogue_version() -> None:
    cache = CatalogueCache()
    builds: list[str] = []

    def build(label: str) -> bytes:
        builds.append(label)
        return label.encode()

    assert cache.whole_json((1082, 1090), lambda: build("v1")) == b"v1"
    assert cache.whole_json((1082, 1090), lambda: build("jamais")) == b"v1"
    # Un instrument modifié (sa version + 1) : la réponse est reconstruite
    assert cache.whole_json((1082, 1091), lambda: build("v2")) == b"v2"
    # Un instrument ajouté, même somme des versions par hasard : le nombre de lignes suffit
    assert cache.whole_json((1083, 1091), lambda: build("v3")) == b"v3"
    assert builds == ["v1", "v2", "v3"]


def test_the_featured_response_is_kept_apart_from_the_whole_one() -> None:
    cache = CatalogueCache()

    assert cache.whole_json((1082, 1090), lambda: b"entier") == b"entier"
    assert cache.featured_json((1082, 1090), lambda: b"origine") == b"origine"
    assert cache.featured_json((1082, 1090), lambda: b"jamais") == b"origine"
    assert cache.featured_json((1082, 1091), lambda: b"origine v2") == b"origine v2"


def test_the_active_catalogue_is_reloaded_only_when_its_version_changes() -> None:
    cache = CatalogueCache()
    loads: list[int] = []

    def load() -> ActiveCatalogue:
        loads.append(1)
        return EMPTY

    assert cache.active((3, 3), load) is EMPTY
    assert cache.active((3, 3), load) is EMPTY
    cache.active((3, 4), load)
    assert len(loads) == 2

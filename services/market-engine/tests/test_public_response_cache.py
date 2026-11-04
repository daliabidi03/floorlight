"""Le cache des lectures publiques (ADR-029 D2) : une réponse par route et paramètres, partagée."""

from collections.abc import Callable

import pytest

from app.services.public_response_cache import MAX_ENTRIES, PublicResponseCache

MAX_AGE_SECONDS = 15.0


class FakeClock:
    def __init__(self) -> None:
        self.now = 1_000.0

    def __call__(self) -> float:
        return self.now


class Counter:
    """Un calcul qui compte ses appels et rend leur numéro."""

    def __init__(self) -> None:
        self.calls = 0

    def __call__(self) -> int:
        self.calls += 1
        return self.calls


def test_a_response_is_kept_for_its_duration_then_computed_again() -> None:
    clock = FakeClock()
    cache = PublicResponseCache(clock)
    compute = Counter()

    assert cache.get_or_compute(("summary", "ONE_DAY"), MAX_AGE_SECONDS, compute) == 1
    clock.now += 14.9
    assert cache.get_or_compute(("summary", "ONE_DAY"), MAX_AGE_SECONDS, compute) == 1
    clock.now += 0.1  # 15 s pile : expirée
    assert cache.get_or_compute(("summary", "ONE_DAY"), MAX_AGE_SECONDS, compute) == 2
    assert compute.calls == 2


def test_each_route_and_its_parameters_have_their_own_response() -> None:
    cache = PublicResponseCache(FakeClock())

    assert (
        cache.get_or_compute(("movers", "EQUITY"), MAX_AGE_SECONDS, lambda: "actions") == "actions"
    )
    assert (
        cache.get_or_compute(("movers", "FOREX"), MAX_AGE_SECONDS, lambda: "devises") == "devises"
    )
    assert cache.get_or_compute(("movers", "EQUITY"), MAX_AGE_SECONDS, lambda: "autre") == "actions"


def test_an_error_is_never_kept() -> None:
    cache = PublicResponseCache(FakeClock())

    def failing() -> str:
        raise LookupError("vitrine pas encore calculée")

    with pytest.raises(LookupError):
        cache.get_or_compute("strategies", MAX_AGE_SECONDS, failing)
    assert cache.get_or_compute("strategies", MAX_AGE_SECONDS, lambda: "prête") == "prête"


def test_a_none_response_is_kept_like_any_other() -> None:
    cache = PublicResponseCache(FakeClock())
    compute = Counter()

    def nothing() -> None:
        compute()

    cache.get_or_compute("empty", MAX_AGE_SECONDS, nothing)
    cache.get_or_compute("empty", MAX_AGE_SECONDS, nothing)
    assert compute.calls == 1


def constant(value: int) -> Callable[[], int]:
    return lambda: value


def test_the_cache_stays_bounded() -> None:
    clock = FakeClock()
    cache = PublicResponseCache(clock)
    first = Counter()
    cache.get_or_compute(("news", "première"), MAX_AGE_SECONDS, first)

    for index in range(MAX_ENTRIES + 50):
        clock.now += 0.001
        cache.get_or_compute(("news", index), MAX_AGE_SECONDS, constant(index))

    # La plus ancienne réponse a été retirée : elle est recalculée ; la plus récente est gardée
    cache.get_or_compute(("news", "première"), MAX_AGE_SECONDS, first)
    assert first.calls == 2
    newest = MAX_ENTRIES + 49
    assert cache.get_or_compute(("news", newest), MAX_AGE_SECONDS, constant(-1)) == newest

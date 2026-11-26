"""Signaux de marché sous charge (AUD-21, EXT-241) : un seul calcul par instrument à la fois.

Avant : trente sessions qui ouvraient la même fiche au même instant lançaient chacune le calcul
(Isolation Forest et LIME sur trois ans de clôtures) ; la machine saturait et le gateway répondait
504 au-delà de 10 s. Désormais, les demandes simultanées d'un même instrument attendent le calcul en
cours et reçoivent son résultat, ou son échec ; deux instruments se calculent toujours en parallèle.
Aucune assertion ne dépend du temps : des verrous font se rencontrer les fils.
"""

import threading
from collections import Counter
from datetime import UTC, datetime

from app.domain.training_data import TrainingDataUnavailableError
from app.services.market_signal_service import MarketSignals, MarketSignalService

SIMULTANEOUS_REQUESTS = 8
WAIT_SECONDS = 5
NOW = datetime(2026, 11, 25, 14, 0, tzinfo=UTC)


def _signals(symbol: str) -> MarketSignals:
    return MarketSignals(
        symbol=symbol,
        last_day=None,
        regime=None,
        regime_span=None,
        regime_periods=[],
        anomalies=[],
        comparison=None,  # type: ignore[arg-type]
        sources=[],
        has_synthetic_days=False,
        computed_at=NOW,
    )


class CountingService(MarketSignalService):
    """Le calcul réel remplacé : il attend que toutes les demandes soient arrivées, puis répond."""

    def __init__(
        self,
        expected_callers: int,
        failure: Exception | None = None,
        side_by_side: threading.Barrier | None = None,
    ) -> None:
        super().__init__(history=None, clock=lambda: NOW)  # type: ignore[arg-type]
        self.computed: Counter[str] = Counter()
        self.expected_callers = expected_callers
        self.failure = failure
        self.side_by_side = side_by_side
        self._arrivals = 0
        self._all_arrived = threading.Event()
        self._count_lock = threading.Lock()

    def signals(self, symbol: str) -> MarketSignals:
        with self._count_lock:
            self._arrivals += 1
            if self._arrivals == self.expected_callers:
                self._all_arrived.set()
        return super().signals(symbol)

    def _compute(self, symbol: str, now: datetime) -> MarketSignals:
        with self._count_lock:
            self.computed[symbol] += 1
        # Toutes les demandes sont parties avant la fin du calcul : elles l'ont bien partagé
        assert self._all_arrived.wait(WAIT_SECONDS)
        if self.side_by_side is not None:
            # Deux calculs en cours au même instant, sinon la barrière ne s'ouvre jamais
            self.side_by_side.wait(WAIT_SECONDS)
        if self.failure is not None:
            raise self.failure
        return _signals(symbol)


def ask_together(service: MarketSignalService, symbols: list[str]) -> list[object]:
    outcomes: list[object] = []
    lock = threading.Lock()

    def ask(symbol: str) -> None:
        try:
            outcome: object = service.signals(symbol)
        except Exception as failure:  # noqa: BLE001 — l'échec partagé est le résultat attendu
            outcome = failure
        with lock:
            outcomes.append(outcome)

    threads = [threading.Thread(target=ask, args=(symbol,)) for symbol in symbols]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(WAIT_SECONDS * 2)
    return outcomes


def test_simultaneous_requests_for_one_instrument_share_a_single_computation() -> None:
    service = CountingService(SIMULTANEOUS_REQUESTS)

    outcomes = ask_together(service, ["KO"] * SIMULTANEOUS_REQUESTS)

    assert service.computed["KO"] == 1
    assert len(outcomes) == SIMULTANEOUS_REQUESTS
    assert len({id(outcome) for outcome in outcomes}) == 1


def test_a_failed_computation_is_shared_never_retried_in_a_row() -> None:
    failure = TrainingDataUnavailableError("market-engine ne répond pas")
    service = CountingService(SIMULTANEOUS_REQUESTS, failure)

    outcomes = ask_together(service, ["KO"] * SIMULTANEOUS_REQUESTS)

    # Relecture n° 2 : avant, chaque demande en attente relançait le calcul l'une après l'autre
    assert service.computed["KO"] == 1
    assert outcomes == [failure] * SIMULTANEOUS_REQUESTS


def test_two_instruments_are_still_computed_side_by_side() -> None:
    service = CountingService(SIMULTANEOUS_REQUESTS, side_by_side=threading.Barrier(2))

    # Chaque calcul attend l'autre à une barrière : en série, elle ne s'ouvrirait jamais et les
    # demandes recevraient une erreur ; en parallèle, les deux calculs passent
    outcomes = ask_together(service, ["KO", "AIR"] * (SIMULTANEOUS_REQUESTS // 2))

    assert service.computed == Counter({"KO": 1, "AIR": 1})
    assert all(isinstance(outcome, MarketSignals) for outcome in outcomes)


def test_a_finished_computation_leaves_no_trace() -> None:
    service = CountingService(1)

    service.signals("KO")

    # La trace du calcul en cours est retirée une fois le calcul fini
    assert service._pending == {}

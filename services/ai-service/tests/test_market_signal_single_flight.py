"""Signaux de marché sous charge (AUD-21, EXT-241) : un seul calcul par instrument à la fois.

Avant : trente sessions qui ouvraient la même fiche au même instant lançaient chacune le calcul
(Isolation Forest et LIME sur trois ans de clôtures) ; la machine saturait et le gateway répondait
504 au-delà de 10 s. Désormais, les demandes simultanées d'un même instrument attendent le calcul en
cours et reçoivent son résultat ; deux instruments différents se calculent toujours en parallèle.
"""

import threading
import time
from collections import Counter
from datetime import UTC, datetime

from app.services.market_signal_service import MarketSignals, MarketSignalService

COMPUTE_SECONDS = 0.2
SIMULTANEOUS_REQUESTS = 8
NOW = datetime(2026, 11, 25, 14, 0, tzinfo=UTC)


class CountingService(MarketSignalService):
    """Le calcul réel remplacé par une attente comptée : seul l'enchaînement est vérifié ici."""

    def __init__(self) -> None:
        super().__init__(history=None, clock=lambda: NOW)  # type: ignore[arg-type]
        self.computed: Counter[str] = Counter()
        self._count_lock = threading.Lock()

    def _compute(self, symbol: str, now: datetime) -> MarketSignals:
        with self._count_lock:
            self.computed[symbol] += 1
        time.sleep(COMPUTE_SECONDS)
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
            computed_at=now,
        )


def ask_together(service: MarketSignalService, symbols: list[str]) -> list[MarketSignals]:
    results: list[MarketSignals] = []
    lock = threading.Lock()

    def ask(symbol: str) -> None:
        signals = service.signals(symbol)
        with lock:
            results.append(signals)

    threads = [threading.Thread(target=ask, args=(symbol,)) for symbol in symbols]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    return results


def test_simultaneous_requests_for_one_instrument_share_a_single_computation() -> None:
    service = CountingService()

    results = ask_together(service, ["KO"] * SIMULTANEOUS_REQUESTS)

    assert service.computed["KO"] == 1
    assert len({id(result) for result in results}) == 1


def test_two_instruments_are_still_computed_side_by_side() -> None:
    service = CountingService()
    started = time.perf_counter()

    ask_together(service, ["KO", "AIR"] * (SIMULTANEOUS_REQUESTS // 2))

    assert service.computed == Counter({"KO": 1, "AIR": 1})
    # En parallèle : à peine plus qu'un seul calcul, pas deux de suite
    assert time.perf_counter() - started < 2 * COMPUTE_SECONDS

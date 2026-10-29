"""Pouls de la plateforme, pour le chapitre « Sous le capot » de la page d'accueil (ADR-015 D6).

Des mesures réelles, lues dans Prometheus, qui interroge les services toutes les 15 secondes :
- cotations reçues par core-api, par seconde, sur la dernière minute ;
- délai de livraison d'une cotation au navigateur, 95e centile sur 5 minutes (NFR-01) ;
- temps de réponse de l'API au gateway, 95e centile sur 5 minutes (règle `floorlight:api_latency`) ;
- services en ligne.

La réponse est gardée 5 secondes : les visiteurs de la page publique ne sollicitent pas Prometheus à
chaque requête. Prometheus injoignable : chaque mesure est vide, jamais inventée.
"""

import logging
import math
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime

import httpx2

_logger = logging.getLogger(__name__)

QUOTES_PER_SECOND = "sum(rate(floorlight_quotes_received_total[1m]))"
QUOTE_DELIVERY_P95 = (
    "histogram_quantile(0.95, sum by (le) (rate(floorlight_quotes_delivery_seconds_bucket[5m])))"
)
API_LATENCY_P95 = "floorlight:api_latency_seconds:p95_5m"
SERVICES_UP = 'up{job!="prometheus"}'
CACHE_SECONDS = 5.0
TIMEOUT_SECONDS = 2.0
MILLISECONDS = 1000


@dataclass(frozen=True, slots=True)
class ServiceState:
    name: str
    is_up: bool


@dataclass(frozen=True, slots=True)
class PlatformPulse:
    quotes_per_second: float | None
    quote_delivery_p95_ms: float | None
    api_p95_ms: float | None
    services: list[ServiceState] = field(default_factory=list)
    measured_at: datetime = field(default_factory=lambda: datetime.now(UTC))


class PlatformPulseReader:
    def __init__(
        self,
        client: httpx2.Client,
        prometheus_url: str,
        monotonic: Callable[[], float] = time.monotonic,
    ) -> None:
        self.client = client
        self.prometheus_url = prometheus_url.rstrip("/")
        self.monotonic = monotonic
        self._cached: tuple[float, PlatformPulse] | None = None

    def read(self) -> PlatformPulse:
        if self._cached is not None and self.monotonic() - self._cached[0] < CACHE_SECONDS:
            return self._cached[1]
        pulse = PlatformPulse(
            quotes_per_second=self._scalar(QUOTES_PER_SECOND),
            quote_delivery_p95_ms=_milliseconds(self._scalar(QUOTE_DELIVERY_P95)),
            api_p95_ms=_milliseconds(self._scalar(API_LATENCY_P95)),
            services=self._services(),
        )
        self._cached = (self.monotonic(), pulse)
        return pulse

    def _query(self, expression: str) -> list[Sample]:
        try:
            response = self.client.get(
                f"{self.prometheus_url}/api/v1/query",
                params={"query": expression},
                timeout=TIMEOUT_SECONDS,
            )
            response.raise_for_status()
            return _samples(response.json())
        except (httpx2.HTTPError, ValueError, KeyError, IndexError, TypeError) as error:
            _logger.warning(
                "mesure Prometheus non lue", extra={"query": expression, "error": str(error)}
            )
            return []

    def _scalar(self, expression: str) -> float | None:
        samples = self._query(expression)
        if not samples:
            return None
        value = float(samples[0].value)
        return None if math.isnan(value) or math.isinf(value) else value

    def _services(self) -> list[ServiceState]:
        states = [
            ServiceState(name=sample.labels.get("job", "?"), is_up=sample.value == "1")
            for sample in self._query(SERVICES_UP)
        ]
        return sorted(states, key=lambda state: state.name)


@dataclass(frozen=True, slots=True)
class Sample:
    """Une valeur d'une réponse instantanée de Prometheus : ses étiquettes et sa valeur en texte."""

    labels: dict[str, str]
    value: str


def _samples(body: object) -> list[Sample]:
    """`{"data": {"result": [{"metric": {...}, "value": [instant, "valeur"]}]}}` → échantillons."""
    if not isinstance(body, dict):
        raise ValueError("réponse de Prometheus inattendue")
    result = body["data"]["result"]
    return [
        Sample(
            labels={str(key): str(label) for key, label in item["metric"].items()},
            value=str(item["value"][1]),
        )
        for item in result
    ]


def _milliseconds(seconds: float | None) -> float | None:
    return None if seconds is None else round(seconds * MILLISECONDS, 1)

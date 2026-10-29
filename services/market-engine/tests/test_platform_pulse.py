"""Pouls de la plateforme (ADR-015, chapitre « Sous le capot ») : mesures lues dans Prometheus,
sur un faux Prometheus ; jamais inventées quand il ne répond pas."""

import httpx2

from app.services.platform_pulse import (
    API_LATENCY_P95,
    QUOTE_DELIVERY_P95,
    QUOTES_PER_SECOND,
    SERVICES_UP,
    PlatformPulseReader,
)

PROMETHEUS = "http://prometheus:9090"


def vector(*samples: tuple[dict[str, str], str]) -> dict[str, object]:
    """Réponse instantanée de Prometheus (`resultType: vector`)."""
    return {
        "status": "success",
        "data": {
            "resultType": "vector",
            "result": [
                {"metric": labels, "value": [1793289600, value]} for labels, value in samples
            ],
        },
    }


ANSWERS = {
    QUOTES_PER_SECOND: vector(({}, "41.25")),
    QUOTE_DELIVERY_P95: vector(({}, "0.0473")),
    API_LATENCY_P95: vector(({}, "NaN")),
    SERVICES_UP: vector(({"job": "gateway"}, "1"), ({"job": "core-api"}, "0")),
}


def prometheus(answers: dict[str, dict[str, object]], asked: list[str]) -> httpx2.Client:
    def answer(request: httpx2.Request) -> httpx2.Response:
        query = request.url.params["query"]
        asked.append(query)
        return httpx2.Response(200, json=answers[query])

    return httpx2.Client(transport=httpx2.MockTransport(answer))


def test_the_measures_are_read_in_prometheus_and_converted_to_milliseconds() -> None:
    asked: list[str] = []

    pulse = PlatformPulseReader(prometheus(ANSWERS, asked), PROMETHEUS).read()

    assert pulse.quotes_per_second == 41.25
    # 0,0473 s = 47,3 ms
    assert pulse.quote_delivery_p95_ms == 47.3
    # Aucune requête sur 5 minutes : Prometheus répond NaN, la mesure reste vide
    assert pulse.api_p95_ms is None
    assert [(state.name, state.is_up) for state in pulse.services] == [
        ("core-api", False),
        ("gateway", True),
    ]


def test_the_answer_is_kept_five_seconds() -> None:
    asked: list[str] = []
    now = [100.0]
    reader = PlatformPulseReader(prometheus(ANSWERS, asked), PROMETHEUS, lambda: now[0])

    reader.read()
    now[0] = 104.9
    reader.read()
    assert len(asked) == 4

    now[0] = 105.1
    reader.read()
    assert len(asked) == 8


def test_an_unreachable_prometheus_gives_empty_measures() -> None:
    def refuse(request: httpx2.Request) -> httpx2.Response:
        raise httpx2.ConnectError("connexion refusée", request=request)

    client = httpx2.Client(transport=httpx2.MockTransport(refuse))

    pulse = PlatformPulseReader(client, PROMETHEUS).read()

    assert (pulse.quotes_per_second, pulse.quote_delivery_p95_ms, pulse.api_p95_ms) == (
        None,
        None,
        None,
    )
    assert pulse.services == []

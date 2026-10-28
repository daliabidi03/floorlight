"""Les requêtes des flux ne partent que vers des sites publics, redirections comprises (SSRF)."""

from collections.abc import Callable

import httpx2
import pytest

from app.services.news_collector import (
    FeedAddressRefusedError,
    Resolver,
    public_destinations_only,
)

PUBLIC = {"www.ecb.europa.eu": ["151.101.1.140"], "feeds.example.com": ["93.184.215.14"]}
Handler = Callable[[httpx2.Request], httpx2.Response]


def resolver(table: dict[str, list[str]]) -> Resolver:
    """Faux DNS : les noms de la table, et aucun autre."""

    def resolve(host: str) -> list[str]:
        if host not in table:
            raise OSError("nom inconnu")
        return table[host]

    return resolve


def client(table: dict[str, list[str]], handler: Handler) -> httpx2.Client:
    return httpx2.Client(
        transport=httpx2.MockTransport(handler),
        follow_redirects=True,
        event_hooks={"request": [public_destinations_only(resolver(table))]},
    )


def answer_rss(request: httpx2.Request) -> httpx2.Response:
    return httpx2.Response(200, content=b"<rss/>")


def test_a_public_site_is_read() -> None:
    with client(PUBLIC, answer_rss) as http:
        assert http.get("https://www.ecb.europa.eu/rss/press.html").status_code == 200


def test_a_public_name_pointing_to_the_docker_network_is_not_contacted() -> None:
    sent: list[str] = []

    def handler(request: httpx2.Request) -> httpx2.Response:
        sent.append(str(request.url))
        return answer_rss(request)

    with (
        client({"evil.example.com": ["172.18.0.4"]}, handler) as http,
        pytest.raises(FeedAddressRefusedError, match="mène à une adresse privée"),
    ):
        http.get("https://evil.example.com/rss")
    assert sent == []


def test_a_redirect_towards_an_internal_service_is_refused() -> None:
    def handler(request: httpx2.Request) -> httpx2.Response:
        if request.url.host == "feeds.example.com":
            return httpx2.Response(302, headers={"location": "https://core-api/internal/v1/x"})
        return answer_rss(request)

    with (
        client(PUBLIC, handler) as http,
        pytest.raises(FeedAddressRefusedError, match="pas un service du réseau interne"),
    ):
        http.get("https://feeds.example.com/rss")


def test_an_unknown_site_is_explained() -> None:
    with (
        client(PUBLIC, answer_rss) as http,
        pytest.raises(FeedAddressRefusedError, match=r"Site introuvable : nowhere\.example\.com"),
    ):
        http.get("https://nowhere.example.com/rss")

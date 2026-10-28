"""Adresses des flux d'actualités : publiques, en HTTPS, jamais un service interne (SSRF)."""

import pytest

from app.domain.feed_address import feed_address_problem, is_public_ip


@pytest.mark.parametrize(
    "url",
    [
        "https://www.ecb.europa.eu/rss/press.html",
        "https://feeds.finance.yahoo.com/rss/2.0/headline?s=KO&region=US&lang=en-US",
        "https://www.federalreserve.gov/feeds/press_all.xml",
    ],
)
def test_the_public_feeds_of_the_catalogue_are_accepted(url: str) -> None:
    assert feed_address_problem(url) is None


@pytest.mark.parametrize(
    ("url", "start"),
    [
        ("http://www.ecb.europa.eu/rss/press.html", "L'adresse doit commencer par https://"),
        ("https://core-api/internal/v1/audit-events", "L'adresse doit désigner un site public"),
        ("https://localhost/rss", "L'adresse doit désigner un site public"),
        ("https://redis.internal/", "L'adresse doit désigner un site public"),
        ("https://10.0.0.5/rss", "L'adresse doit nommer un site, pas une adresse IP"),
        ("https://[::1]/rss", "L'adresse doit nommer un site, pas une adresse IP"),
        ("https://169.254.169.254/latest/meta-data", "L'adresse doit nommer un site, pas"),
        ("https://www.ecb.europa.eu:8081/rss", "L'adresse ne doit pas préciser de port"),
        ("https://admin:secret@www.ecb.europa.eu/rss", "L'adresse ne doit pas contenir"),
        ("https:///rss", "L'adresse doit nommer un site"),
        ("https://www.ecb.europa.eu/" + "a" * 500, "L'adresse dépasse 500 caractères"),
    ],
    ids=[
        "sans chiffrement",
        "service interne",
        "localhost",
        "nom privé",
        "adresse IP privée",
        "adresse IPv6",
        "métadonnées de l'hébergeur",
        "port",
        "identifiants",
        "sans site",
        "trop longue",
    ],
)
def test_an_address_that_could_reach_the_internal_network_is_refused(url: str, start: str) -> None:
    problem = feed_address_problem(url)

    assert problem is not None
    assert problem.startswith(start)


@pytest.mark.parametrize(
    ("address", "is_public"),
    [
        ("151.101.1.140", True),
        ("2a04:4e42::396", True),
        ("10.0.0.5", False),
        ("172.18.0.4", False),  # réseau Docker
        ("127.0.0.1", False),
        ("169.254.169.254", False),
        ("::1", False),
        ("pas une adresse", False),
    ],
)
def test_only_addresses_reachable_on_the_internet_are_public(address: str, is_public: bool) -> None:
    assert is_public_ip(address) is is_public

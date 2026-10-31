"""Inflation des pays du monde (ADR-022 D7) : réponses de l'API de la Banque mondiale."""

import json

from app.domain.world_inflation import CountryInflation, countries_of, inflation_of

COUNTRIES = json.dumps(
    [
        {"page": 1, "pages": 1, "per_page": "400", "total": 3},
        [
            {"id": "TUN", "region": {"id": "MEA"}},
            {"id": "FRA", "region": {"id": "ECS"}},
            {"id": "WLD", "region": {"id": "NA"}},
        ],
    ]
)
INFLATION = json.dumps(
    [
        {"page": 1, "pages": 1, "per_page": 400, "total": 4},
        [
            {
                "countryiso3code": "TUN",
                "country": {"value": "Tunisia"},
                "date": "2025",
                "value": 6.1,
            },
            {
                "countryiso3code": "FRA",
                "country": {"value": "France"},
                "date": "2025",
                "value": None,
            },
            {"countryiso3code": "WLD", "country": {"value": "World"}, "date": "2025", "value": 4.4},
            {
                "countryiso3code": "ARG",
                "country": {"value": "Argentina"},
                "date": "2024",
                "value": 200.0,
            },
        ],
    ]
)


def test_aggregates_are_not_countries() -> None:
    assert countries_of(COUNTRIES) == {"TUN", "FRA"}


def test_only_listed_countries_with_a_value_are_kept() -> None:
    assert inflation_of(INFLATION, countries_of(COUNTRIES)) == [
        CountryInflation("TUN", "Tunisia", 2025, 6.1)
    ]


def test_an_empty_answer_gives_no_country() -> None:
    assert inflation_of(json.dumps([{"page": 0}, None]), {"TUN"}) == []

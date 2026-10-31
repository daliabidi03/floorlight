"""Recherche intelligente dans le catalogue (ADR-022 D5) : symbole, nom, ISIN, secteur, sans
accents, avec fautes de frappe, résultats classés."""

from decimal import Decimal

from app.domain.instrument import AssetClass, Instrument
from app.domain.instrument_search import (
    MatchedField,
    normalize,
    search,
    typo_distance,
)
from app.domain.sector_taxonomy import Sector


def equity(symbol: str, name: str, isin: str, sector: Sector) -> Instrument:
    return Instrument(
        symbol=symbol,
        name=name,
        asset_class=AssetClass.EQUITY,
        market_code="NASDAQ",
        currency="USD",
        tick_size=Decimal("0.01"),
        lot_size=Decimal("1"),
        description=name,
        attributes={"isin": isin},
        sector=sector,
    )


CATALOGUE = [
    equity("KO", "Coca-Cola", "US1912161007", Sector.CONSUMER_STAPLES),
    equity("NESN", "Nestlé", "CH0038863350", Sector.CONSUMER_STAPLES),
    equity("MSFT", "Microsoft", "US5949181045", Sector.INFORMATION_TECHNOLOGY),
    equity("MC", "LVMH Moët Hennessy Louis Vuitton", "FR0000121014", Sector.CONSUMER_DISCRETIONARY),
    equity("KOF", "Coca-Cola FEMSA", "US1912EXAMPLE", Sector.CONSUMER_STAPLES),
]


def symbols(query: str, limit: int = 10) -> list[str]:
    return [hit.instrument.symbol for hit in search(CATALOGUE, query, limit)]


def test_text_is_compared_without_case_accents_or_punctuation() -> None:
    assert normalize("  Nestlé S.A. ") == "nestle s a"
    assert normalize("Moët") == "moet"


def test_an_exact_symbol_comes_before_a_symbol_that_starts_the_same() -> None:
    assert symbols("ko") == ["KO", "KOF"]


def test_an_isin_finds_its_instrument() -> None:
    [hit] = search(CATALOGUE, "fr0000121014", 5)
    assert hit.instrument.symbol == "MC"
    assert hit.matched is MatchedField.ISIN


def test_a_name_is_found_without_its_accents() -> None:
    assert symbols("nestle") == ["NESN"]
    assert symbols("moet") == ["MC"]


def test_every_word_must_match() -> None:
    assert symbols("coca femsa") == ["KOF"]
    assert symbols("coca microsoft") == []


def test_a_sector_finds_its_companies_after_the_names() -> None:
    hits = search(CATALOGUE, "technologies", 5)
    assert [hit.instrument.symbol for hit in hits] == ["MSFT"]
    assert hits[0].matched is MatchedField.SECTOR


def test_typos_are_tolerated_and_ranked_after_exact_matches() -> None:
    # Inversion de deux lettres : une faute ; « microsfot » a 9 lettres, deux fautes permises
    assert symbols("nestel") == ["NESN"]
    assert symbols("microsfot") == ["MSFT"]
    assert symbols("micorsoft") == ["MSFT"]


def test_short_words_must_be_exact() -> None:
    # « koc » (3 lettres) n'est pas « ko » avec une faute
    assert symbols("koc") == []


def test_typo_distance_counts_each_kind_of_typo() -> None:
    assert typo_distance("nestel", "nestle", 1) == 1  # inversion
    assert typo_distance("nesle", "nestle", 1) == 1  # lettre en moins
    assert typo_distance("nesttle", "nestle", 1) == 1  # lettre en trop
    assert typo_distance("nastle", "nestle", 1) == 1  # lettre remplacée
    assert typo_distance("micros", "microsoft", 1) == 0  # début d'un mot en cours de saisie
    assert typo_distance("xestle", "nestle", 1) is None  # première lettre fausse


def test_results_are_limited_and_an_empty_query_finds_nothing() -> None:
    assert symbols("coca", limit=1) == ["KO"]
    assert symbols("  ") == []

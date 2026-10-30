"""Assemblage du catalogue élargi (ADR-016) : listes, identifiants, cours de départ.

1. Les listes de constituants (Wikipédia) donnent les sociétés, leur place et leur secteur ; une
   société de plusieurs listes (LVMH : CAC 40 et Euro Stoxx 50) est un seul instrument, membre
   des deux indices.
2. Un symbole Floorlight est le symbole de la place ; s'il est déjà pris par une autre société,
   il reçoit le suffixe de sa place (« BA » Boeing, « BA-L » BAE Systems).
3. Wikidata (CC0) donne ISIN, LEI, site officiel et nom ; Yahoo Finance, le cours de départ, la
   volatilité et le volume quotidien moyen d'un an de cours journaliers.
4. Une société sans cours chez Yahoo est retirée, avec sa raison : aucun prix n'est inventé. Les
   valeurs de Tunis, sans source libre, sont simulées depuis une base synthétique, étiquetée.
"""

import logging
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from decimal import ROUND_HALF_EVEN, Decimal
from typing import Any

from app.domain.bond_pricing import FixedRateBond
from app.domain.instrument_definition import (
    COMMODITY_MEAN_REVERSION,
    EQUITY_START,
    FOREX_START,
    INDEX_START,
)
from app.domain.official_curve import OfficialCurve, bond_clean_price
from app.domain.reference_statistics import (
    DailyBar,
    ReferenceStatistics,
    reference_statistics,
    tick_size_for,
)
from app.domain.sector_taxonomy import company_sector
from app.services.catalogue_build import constituents
from app.services.catalogue_build.constituents import Constituent, floorlight_ticker
from app.services.catalogue_build.curated import (
    EXISTING_MARKET_DELAYS,
    EXISTING_MARKET_TICKS,
    MARKET_CURRENCIES,
    NEW_BCT_PAIRS,
    NEW_BONDS,
    NEW_COMMODITIES,
    NEW_INDICES,
    NEW_MARKETS,
    NEW_YAHOO_PAIRS,
    CuratedInstrument,
    RepresentativeBond,
)
from app.services.catalogue_build.sources import CatalogueSources, WikidataFacts

_logger = logging.getLogger(__name__)

VOLATILITY_PLACES = Decimal("0.01")
PRICE_PLACES = 10
# Valeurs de Tunis : aucune source libre de cours (ADR-010) ; base synthétique, étiquetée
TUNIS_SYNTHETIC_PRICE = Decimal("10.00")
TUNIS_SYNTHETIC_VOLATILITY = 0.20
TUNIS_SYNTHETIC_REFERENCE = (
    "Base synthétique de 10 TND : aucune source libre ne publie les cours de la Bourse de Tunis"
)
# Paires du dinar : cours officiel de la BCT ; volatilité d'ordre de grandeur (comme USD/TND)
DINAR_PAIR_VOLATILITY = 0.06
GERMANY = "DE"
BASIS_POINTS_PER_PERCENT = 100
# Devises de cotation de Yahoo en centièmes : facteur vers l'unité affichée
CENTS = {"GBp": ("GBP", Decimal("0.01")), "USX": ("USD", Decimal("0.01"))}
# Suffixe d'un symbole déjà pris par une autre société (« BA » Boeing, « BA-L » BAE Systems)
MARKET_SUFFIX = {
    "NYSE": "US",
    "NASDAQ": "US",
    "CBOE_BZX": "US",
    "LSE": "L",
    "EURONEXT_PARIS": "PA",
    "EURONEXT_AMSTERDAM": "AS",
    "EURONEXT_BRUSSELS": "BR",
    "XETRA": "DE",
    "BORSA_ITALIANA": "MI",
    "BME": "MC",
    "NASDAQ_HELSINKI": "HE",
    "SIX": "SW",
    "TSE": "T",
    "HKEX": "HK",
    "NSE": "NS",
    "BVMT": "TN",
}
LIST_PRIORITY = (
    "SPX",
    "SX5E",
    "CAC40",
    "DAX",
    "FTSE100",
    "SMI",
    "TPXC30",
    "NIFTY50",
    "HSI",
    "TUNINDEX",
)


@dataclass(frozen=True, slots=True)
class ConstituentList:
    code: str
    name: str
    language: str
    page: str
    parse: Callable[[str], list[Constituent]]

    @property
    def url(self) -> str:
        return f"https://{self.language}.wikipedia.org/wiki/{self.page}"


CONSTITUENT_LISTS: tuple[ConstituentList, ...] = (
    ConstituentList("SPX", "S&P 500", "en", "List_of_S&P_500_companies", constituents.sp500),
    ConstituentList("SX5E", "Euro Stoxx 50", "en", "EURO_STOXX_50", constituents.euro_stoxx_50),
    ConstituentList("CAC40", "CAC 40", "en", "CAC_40", constituents.cac_40),
    ConstituentList("DAX", "DAX", "en", "DAX", constituents.dax),
    ConstituentList("FTSE100", "FTSE 100", "en", "FTSE_100_Index", constituents.ftse_100),
    ConstituentList("SMI", "Swiss Market Index", "en", "Swiss_Market_Index", constituents.smi),
    ConstituentList("TPXC30", "TOPIX Core30", "ja", "TOPIX_Core30", constituents.topix_core30),
    ConstituentList("NIFTY50", "NIFTY 50", "en", "NIFTY_50", constituents.nifty_50),
    ConstituentList("HSI", "Hang Seng Index", "en", "Hang_Seng_Index", constituents.hang_seng),
    ConstituentList("TUNINDEX", "TUNINDEX", "fr", "Tunindex", constituents.tunindex),
)


@dataclass(frozen=True, slots=True)
class ExistingInstrument:
    symbol: str
    yahoo_symbol: str | None
    asset_class: str


@dataclass(slots=True)
class Company:
    """Une société du catalogue, réunie à travers les listes."""

    first: Constituent
    memberships: list[str] = field(default_factory=list)
    symbol: str = ""
    is_existing: bool = False

    @property
    def key(self) -> str:
        return company_key(self.first)


@dataclass(frozen=True, slots=True)
class YahooReference:
    """Cours de départ d'un instrument chez Yahoo, dans l'unité affichée par Floorlight."""

    statistics: ReferenceStatistics
    currency: str
    price_scale: Decimal
    long_name: str | None


def company_key(constituent: Constituent) -> str:
    """Une société par symbole Yahoo ; à Tunis (sans symbole Yahoo), par symbole de la place."""
    return constituent.yahoo_symbol or f"{constituent.market_code}:{constituent.local_ticker}"


def merge_companies(
    lists: Mapping[str, Sequence[Constituent]], existing: Sequence[ExistingInstrument]
) -> list[Company]:
    """Les sociétés des listes, dans l'ordre de priorité, chacune avec tous ses indices."""
    companies: dict[str, Company] = {}
    for code in LIST_PRIORITY:
        for constituent in lists.get(code, ()):
            company = companies.setdefault(company_key(constituent), Company(constituent))
            if code not in company.memberships:
                company.memberships.append(code)
    existing_symbols = {item.yahoo_symbol: item.symbol for item in existing if item.yahoo_symbol}
    for company in companies.values():
        if company.key in existing_symbols:
            company.symbol = existing_symbols[company.key]
            company.is_existing = True
    return list(companies.values())


def assign_symbols(companies: Sequence[Company], taken: set[str]) -> None:
    """Symbole de chaque nouvelle société : celui de la place, ou suffixé s'il est déjà pris."""
    used = set(taken) | {company.symbol for company in companies if company.symbol}
    for company in companies:
        if company.symbol:
            continue
        candidate = floorlight_ticker(company.first.local_ticker)
        if candidate in used:
            candidate = f"{candidate}-{MARKET_SUFFIX[company.first.market_code]}"
        if candidate in used:
            raise ValueError(f"Symbole « {candidate} » en double malgré le suffixe.")
        company.symbol = candidate
        used.add(candidate)


def unlisted_equity_updates(
    existing: Sequence[ExistingInstrument], companies: Sequence[Company]
) -> list[dict[str, Any]]:
    """Actions d'origine absentes des listes (TSMC, Samsung…) : secteur classé par Floorlight."""
    listed = {company.key for company in companies}
    return [
        {
            "symbol": item.symbol,
            "sector": company_sector(item.yahoo_symbol).value,
            "sectorSource": "classement Floorlight (activité principale)",
            "indexMemberships": [],
        }
        for item in existing
        if item.asset_class == "EQUITY" and item.yahoo_symbol and item.yahoo_symbol not in listed
    ]


def yahoo_reference(document: Mapping[str, Any] | None) -> YahooReference | None:
    """Statistiques d'un an de cours journaliers Yahoo ; None si le graphique est vide."""
    if document is None:
        return None
    results = document.get("chart", {}).get("result") or []
    if not results:
        return None
    result = results[0]
    meta = result.get("meta", {})
    quote = (result.get("indicators", {}).get("quote") or [{}])[0]
    timestamps = result.get("timestamp") or []
    closes = quote.get("close") or [None] * len(timestamps)
    volumes = quote.get("volume") or [None] * len(timestamps)
    bars = [
        DailyBar(datetime.fromtimestamp(stamp, tz=UTC).date(), close, volume)
        for stamp, close, volume in zip(timestamps, closes, volumes, strict=False)
    ]
    statistics = reference_statistics(bars)
    if statistics is None:
        return None
    currency, scale = CENTS.get(meta.get("currency", ""), (meta.get("currency", ""), Decimal(1)))
    return YahooReference(
        statistics, currency, scale, meta.get("longName") or meta.get("shortName")
    )


def _decimal_price(value: float, scale: Decimal) -> Decimal:
    return (Decimal(repr(value)) * scale).quantize(Decimal(1).scaleb(-6), ROUND_HALF_EVEN)


def _volatility(value: float | None, default: float) -> float:
    if value is None:
        return default
    return float(Decimal(repr(value)).quantize(VOLATILITY_PLACES, ROUND_HALF_EVEN))


def _reference_text(day: date) -> str:
    return f"Yahoo Finance, dernier cours du {day.strftime('%d/%m/%Y')}"


def _market_tick(market_code: str) -> Decimal:
    for market in NEW_MARKETS:
        if market.code == market_code:
            return market.default_tick
    return EXISTING_MARKET_TICKS[market_code]


def _market_delay(market_code: str) -> int | None:
    for market in NEW_MARKETS:
        if market.code == market_code:
            return market.yahoo_delay_minutes
    return EXISTING_MARKET_DELAYS.get(market_code)


@dataclass(slots=True)
class BuildReport:
    instruments: list[dict[str, Any]] = field(default_factory=list)
    updates: list[dict[str, Any]] = field(default_factory=list)
    dropped: list[dict[str, str]] = field(default_factory=list)


class CatalogueBuilder:
    def __init__(
        self,
        sources: CatalogueSources,
        existing: Sequence[ExistingInstrument],
        curves: Mapping[str, OfficialCurve],
        dinar_rates: Mapping[str, Decimal],
        dinar_rates_day: date,
        today: date,
    ) -> None:
        self.sources = sources
        self.existing = existing
        self.curves = curves
        self.dinar_rates = dinar_rates
        self.dinar_rates_day = dinar_rates_day
        self.today = today
        self.report = BuildReport()

    # --- Actions --------------------------------------------------------------------------------

    def read_lists(self) -> dict[str, list[Constituent]]:
        return {
            item.code: item.parse(self.sources.wikitext(item.language, item.page))
            for item in CONSTITUENT_LISTS
        }

    def build_equities(self, lists: Mapping[str, Sequence[Constituent]]) -> list[Company]:
        companies = merge_companies(lists, self.existing)
        curated = {
            item.symbol
            for item in (*NEW_YAHOO_PAIRS, *NEW_BCT_PAIRS, *NEW_COMMODITIES, *NEW_INDICES)
        }
        curated |= {bond.symbol for bond in NEW_BONDS}
        assign_symbols(companies, {item.symbol for item in self.existing} | curated)
        facts = self._wikidata(companies)
        for index, company in enumerate(companies, start=1):
            if index % 50 == 0:
                _logger.info("sociétés traitées", extra={"count": index, "total": len(companies)})
            identity = facts.get(company.key)
            if company.is_existing:
                self.report.updates.append(self._identity_update(company, identity))
                continue
            row = self._new_equity(company, identity)
            if row is not None:
                self.report.instruments.append(row)
        self.report.updates.extend(unlisted_equity_updates(self.existing, companies))
        return companies

    def _wikidata(self, companies: Sequence[Company]) -> dict[str, WikidataFacts]:
        by_language: dict[str, list[Company]] = {}
        for company in companies:
            if company.first.wiki_title is not None:
                by_language.setdefault(company.first.wiki_language, []).append(company)
        facts: dict[str, WikidataFacts] = {}
        for language, members in by_language.items():
            titles = [member.first.wiki_title for member in members if member.first.wiki_title]
            items = self.sources.wikidata_items(language, titles)
            entity_facts = self.sources.wikidata_facts(sorted(set(items.values())))
            for member in members:
                item = items.get(member.first.wiki_title or "")
                if item is not None and item in entity_facts:
                    facts[member.key] = entity_facts[item]
        return facts

    def _identity(self, company: Company, identity: WikidataFacts | None) -> dict[str, Any]:
        first = company.first
        return {
            "sector": first.sector.value,
            "sectorSource": first.sector_source,
            "indexMemberships": company.memberships,
            "isin": first.isin or (identity.isin if identity else None),
            "lei": identity.lei if identity else None,
            "officialWebsite": identity.website if identity else None,
            "wikidataItem": identity.item if identity else None,
            "cik": first.cik or (identity.cik if identity else None),
        }

    def _identity_update(self, company: Company, identity: WikidataFacts | None) -> dict[str, Any]:
        return {"symbol": company.symbol, **self._identity(company, identity)}

    def _display_name(self, company: Company, identity: WikidataFacts | None) -> str:
        """Nom affiché : celui de la liste, sauf en japonais (nom anglais de Wikidata)."""
        if company.first.wiki_language == "ja" and identity is not None and identity.label_en:
            return identity.label_en
        return company.first.name

    def _new_equity(
        self, company: Company, identity: WikidataFacts | None
    ) -> dict[str, Any] | None:
        first = company.first
        name = self._display_name(company, identity)
        if first.yahoo_symbol is None:
            return self._synthetic_tunis_equity(company, identity, name)
        reference = yahoo_reference(self.sources.yahoo_chart(first.yahoo_symbol))
        if reference is None:
            self.report.dropped.append(
                {
                    "name": name,
                    "yahooSymbol": first.yahoo_symbol,
                    "reason": "aucun cours chez Yahoo",
                }
            )
            return None
        expected_currency = MARKET_CURRENCIES[first.market_code]
        if reference.currency != expected_currency:
            self.report.dropped.append(
                {
                    "name": name,
                    "yahooSymbol": first.yahoo_symbol,
                    "reason": f"cotée en {reference.currency}, pas en {expected_currency}",
                }
            )
            return None
        statistics = reference.statistics
        price = _decimal_price(statistics.last_close, reference.price_scale)
        return {
            "symbol": company.symbol,
            "name": name,
            "assetClass": "EQUITY",
            "marketCode": first.market_code,
            "currency": expected_currency,
            "tickSize": str(tick_size_for(price, _market_tick(first.market_code))),
            "description": "Action ordinaire.",
            "attributes": {},
            "historySymbol": first.yahoo_symbol,
            "referencePrice": str(price),
            "referencePriceAsOf": statistics.last_day.isoformat(),
            "referencePriceSource": _reference_text(statistics.last_day),
            "quoteProvider": "YAHOO_FINANCE",
            "quoteDelayMinutes": _market_delay(first.market_code),
            "providerPriceScale": str(reference.price_scale),
            "model": "MERTON",
            "parameters": {
                **EQUITY_START,
                "volatility": _volatility(statistics.volatility, EQUITY_START["volatility"]),
                "averageDailyVolume": round(statistics.average_daily_volume),
            },
            **self._identity(company, identity),
        }

    def _synthetic_tunis_equity(
        self, company: Company, identity: WikidataFacts | None, name: str
    ) -> dict[str, Any]:
        return {
            "symbol": company.symbol,
            "name": name,
            "assetClass": "EQUITY",
            "marketCode": "BVMT",
            "currency": "TND",
            "tickSize": "0.01",
            "description": "Action ordinaire cotée à la Bourse de Tunis (cours simulés).",
            "attributes": {},
            "historySymbol": None,
            "referencePrice": str(TUNIS_SYNTHETIC_PRICE),
            "referencePriceAsOf": self.today.isoformat(),
            "referencePriceSource": TUNIS_SYNTHETIC_REFERENCE,
            "quoteProvider": None,
            "quoteDelayMinutes": None,
            "providerPriceScale": "1",
            "model": "MERTON",
            "parameters": {
                **EQUITY_START,
                "volatility": TUNIS_SYNTHETIC_VOLATILITY,
                "averageDailyVolume": 0,
            },
            **self._identity(company, identity),
        }

    # --- Devises, matières premières, indices ---------------------------------------------------

    def build_curated(self) -> None:
        for item in (*NEW_YAHOO_PAIRS, *NEW_COMMODITIES, *NEW_INDICES):
            row = self._yahoo_curated(item)
            if row is not None:
                self.report.instruments.append(row)
        for item in NEW_BCT_PAIRS:
            row = self._dinar_pair(item)
            if row is not None:
                self.report.instruments.append(row)

    def _yahoo_curated(self, item: CuratedInstrument) -> dict[str, Any] | None:
        if item.yahoo_symbol is None:
            raise ValueError(f"{item.symbol} : symbole Yahoo attendu.")
        reference = yahoo_reference(self.sources.yahoo_chart(item.yahoo_symbol))
        if reference is None:
            self.report.dropped.append(
                {
                    "name": item.name,
                    "yahooSymbol": item.yahoo_symbol,
                    "reason": "aucun cours chez Yahoo",
                }
            )
            return None
        statistics = reference.statistics
        price = _decimal_price(statistics.last_close, reference.price_scale)
        model, parameters, currency, tick, attributes = self._curated_model(item, reference, price)
        return {
            "symbol": item.symbol,
            "name": item.name,
            "assetClass": item.asset_class,
            "marketCode": item.market_code,
            "currency": currency,
            "tickSize": str(tick),
            "description": item.description,
            "attributes": attributes,
            "historySymbol": item.yahoo_symbol,
            "referencePrice": str(price),
            "referencePriceAsOf": statistics.last_day.isoformat(),
            "referencePriceSource": _reference_text(statistics.last_day),
            "quoteProvider": item.quote_provider,
            "quoteDelayMinutes": item.delay_minutes,
            "providerPriceScale": str(reference.price_scale),
            "model": model,
            "parameters": parameters,
        }

    def _curated_model(
        self, item: CuratedInstrument, reference: YahooReference, price: Decimal
    ) -> tuple[str, dict[str, float], str, Decimal, dict[str, Any]]:
        statistics = reference.statistics
        volume = round(statistics.average_daily_volume)
        match item.asset_class:
            case "FOREX":
                base, quote = item.name.split("/")
                return (
                    "GBM",
                    {
                        **FOREX_START,
                        "volatility": _volatility(statistics.volatility, FOREX_START["volatility"]),
                        "averageDailyVolume": 0,
                    },
                    quote,
                    tick_size_for(price, Decimal("0.0001")),
                    {"baseCurrency": base, "quoteCurrency": quote},
                )
            case "COMMODITY":
                return (
                    "MEAN_REVERTING",
                    {
                        "meanReversion": COMMODITY_MEAN_REVERSION,
                        "longTermPrice": float(price),
                        "volatility": _volatility(statistics.volatility, 0.30),
                        "averageDailyVolume": volume,
                    },
                    reference.currency,
                    item.tick or Decimal("0.01"),
                    {"unit": item.unit},
                )
            case _:
                return (
                    "MERTON",
                    {
                        **INDEX_START,
                        "volatility": _volatility(statistics.volatility, INDEX_START["volatility"]),
                        "averageDailyVolume": 0,
                    },
                    reference.currency,
                    tick_size_for(price, Decimal("0.01")),
                    {},
                )

    def _dinar_pair(self, item: CuratedInstrument) -> dict[str, Any] | None:
        base = item.name.split("/")[0]
        rate = self.dinar_rates.get(base)
        if rate is None:
            self.report.dropped.append(
                {
                    "name": item.name,
                    "yahooSymbol": "",
                    "reason": "devise absente des cours de la BCT",
                }
            )
            return None
        price = rate.quantize(Decimal(1).scaleb(-6), ROUND_HALF_EVEN)
        return {
            "symbol": item.symbol,
            "name": item.name,
            "assetClass": "FOREX",
            "marketCode": "FOREX",
            "currency": "TND",
            "tickSize": str(tick_size_for(price, Decimal("0.0001"))),
            "description": item.description,
            "attributes": {"baseCurrency": base, "quoteCurrency": "TND"},
            "historySymbol": None,
            "referencePrice": str(price),
            "referencePriceAsOf": self.dinar_rates_day.isoformat(),
            "referencePriceSource": (
                "Banque centrale de Tunisie, cours moyen du "
                f"{self.dinar_rates_day.strftime('%d/%m/%Y')}"
            ),
            "quoteProvider": "BCT",
            "quoteDelayMinutes": None,
            "providerPriceScale": "1",
            "model": "GBM",
            "parameters": {
                **FOREX_START,
                "volatility": DINAR_PAIR_VOLATILITY,
                "averageDailyVolume": 0,
            },
        }

    # --- Obligations ----------------------------------------------------------------------------

    def build_bonds(self) -> dict[str, dict[str, Any]]:
        """Obligations types ; rend les écarts de crédit estimés (pays → écart, source)."""
        germany = self.sources.ecb_long_term_rate(GERMANY)
        spreads: dict[str, dict[str, Any]] = {}
        for bond in NEW_BONDS:
            # Points de base entiers, comme les obligations d'origine (BondTerms : int)
            spread_bps = 0
            spread_note: dict[str, Any] = {}
            if bond.credit_spread_country is not None:
                country_rate = self.sources.ecb_long_term_rate(bond.credit_spread_country)
                if germany is None or country_rate is None:
                    raise ValueError(f"Taux à 10 ans de la BCE absent pour {bond.country}.")
                spread_bps = round((country_rate[1] - germany[1]) * BASIS_POINTS_PER_PERCENT)
                spread_note = {
                    "country": bond.country,
                    "spreadBps": spread_bps,
                    "month": country_rate[0],
                    "countryRate": country_rate[1],
                    "germanyRate": germany[1],
                }
                spreads[bond.country] = spread_note
            self.report.instruments.append(self._bond_row(bond, spread_bps, spread_note))
        return spreads

    def _bond_row(
        self, bond: RepresentativeBond, spread_bps: int, spread_note: Mapping[str, Any]
    ) -> dict[str, Any]:
        attributes: dict[str, Any] = {
            "issuer": bond.issuer,
            "faceValue": "100",
            "couponRate": str(bond.coupon_rate),
            "maturityDate": bond.maturity,
            "curveCurrency": bond.currency,
            "issuerCountry": bond.country,
            "couponFrequency": bond.coupon_frequency,
            "creditSpreadBps": spread_bps,
            "isRepresentativeIssue": True,
        }
        if bond.curve is not None:
            attributes["officialCurve"] = bond.curve
        if spread_note:
            attributes["creditSpreadSource"] = (
                f"Estimé : taux à 10 ans {spread_note['countryRate']} % moins celui de l'Allemagne "
                f"{spread_note['germanyRate']} %, BCE (statistiques de convergence), "
                f"{spread_note['month']}"
            )
        curve = self.curves.get(bond.curve) if bond.curve is not None else None
        fixed_rate = FixedRateBond(
            float(bond.coupon_rate), date.fromisoformat(bond.maturity), bond.coupon_frequency
        )
        if curve is not None:
            price = Decimal(repr(bond_clean_price(curve, fixed_rate, spread_bps))).quantize(
                Decimal("0.001"), ROUND_HALF_EVEN
            )
            reference_source = (
                f"Calculé sur la courbe officielle du {curve.day.strftime('%d/%m/%Y')} "
                "(Nelson-Siegel), plus l'écart de crédit"
            )
            as_of = curve.day
        else:
            price = Decimal("100.000")
            reference_source = "Valeur nominale : aucune courbe officielle libre (dinar tunisien)"
            as_of = self.today
        return {
            "symbol": bond.symbol,
            "name": bond.name,
            "assetClass": "BOND",
            "marketCode": bond.market_code,
            "currency": bond.currency,
            "tickSize": "0.001",
            "description": "Obligation d'État à taux fixe (émission type).",
            "attributes": attributes,
            "historySymbol": None,
            "referencePrice": str(price),
            "referencePriceAsOf": as_of.isoformat(),
            "referencePriceSource": reference_source,
            "quoteProvider": "OFFICIAL_CURVE" if bond.curve is not None else None,
            "quoteDelayMinutes": None,
            "providerPriceScale": "1",
            "model": "YIELD_CURVE",
            "parameters": {"averageDailyVolume": 0},
        }

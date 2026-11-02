"""Instruments gérés par l'administrateur (ADM-02, ADR-007 D20).

Liste paginée, filtrée et triée par le serveur, et son export CSV (archivés compris, refonte 2
ADR-022 D11), ajout, modification des informations descriptives, archivage et
réactivation. Chaque action :
- respecte les règles de la classe d'actifs (`instrument_definition.py`) ;
- est refusée si l'instrument a changé depuis sa lecture (version, 409) ;
- est inscrite dans la boîte d'envoi du journal d'audit, dans la même transaction ;
- fait reconstruire le fil des prix quand elle le concerne (version des paramètres, D18).

Un instrument ajouté reçoit le modèle de prix de sa classe et 5 ans d'historique synthétique
(F-MKT-12) ; ses caractéristiques financières (place, devise, pas, coupon, échéance) ne changent
plus ensuite : l'historique et les cotations en dépendent.
"""

import json
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from enum import StrEnum

from sqlalchemy import Connection, Engine, RowMapping, text

from app.domain.bond_pricing import FixedRateBond, clean_price
from app.domain.instrument import AssetClass
from app.domain.instrument_definition import (
    MARKET_CURRENCY,
    MARKETS_OF_CLASS,
    PAIR_CURRENCIES,
    NewInstrument,
    attributes_of,
    currency_of,
    instrument_problem,
    starting_model,
)
from app.domain.price_models import nelson_siegel_yield
from app.domain.quote import round_to_tick
from app.domain.quote_route import YAHOO_DELAY_MINUTES, QuoteProvider
from app.domain.sector_taxonomy import Sector
from app.domain.text_search import ACCENTED, PLAIN, like_pattern
from app.services.audit_outbox import Author, record_action
from app.services.errors import ConflictError, InstrumentNotFoundError, RuleViolationError
from app.services.history_service import ensure_history
from app.services.simulation_repository import SimulationRepository

AUDIT_TARGET_TYPE = "INSTRUMENT"
CREATED = "INSTRUMENT_CREATED"
UPDATED = "INSTRUMENT_UPDATED"
STATUS_CHANGED = "INSTRUMENT_STATUS_CHANGED"
NO_VALUE = "—"
# Informations descriptives modifiables, par classe d'actifs (dans `attributes`)
DESCRIPTIVE_ATTRIBUTES: Mapping[AssetClass, tuple[str, ...]] = {
    # Le secteur d'une action a sa colonne (ADR-016 D3)
    AssetClass.EQUITY: (),
    AssetClass.COMMODITY: ("unit",),
    AssetClass.FOREX: (),
    AssetClass.BOND: ("issuer", "issuerCountry"),
    AssetClass.INDEX: (),
}


@dataclass(frozen=True, slots=True)
class AdminInstrument:
    symbol: str
    name: str
    asset_class: AssetClass
    market_code: str
    currency: str
    tick_size: Decimal
    lot_size: Decimal
    description: str
    history_symbol: str | None
    attributes: Mapping[str, object]
    sector: Sector | None
    reference_price: Decimal
    is_active: bool
    version: int
    updated_at: datetime


@dataclass(frozen=True, slots=True)
class MarketChoice:
    code: str
    name: str
    currency: str | None


@dataclass(frozen=True, slots=True)
class InstrumentChoices:
    """Ce que l'on peut choisir à la création d'un instrument : places et devises des paires."""

    markets: dict[AssetClass, list[MarketChoice]]
    pair_currencies: tuple[str, ...]


class InstrumentSort(StrEnum):
    SYMBOL = "SYMBOL"
    NAME = "NAME"
    ASSET_CLASS = "ASSET_CLASS"
    MARKET = "MARKET"
    UPDATED = "UPDATED"


class InstrumentStatusFilter(StrEnum):
    ACTIVE = "ACTIVE"
    ARCHIVED = "ARCHIVED"
    ALL = "ALL"


COUNT_QUERY = "SELECT count(*) FROM instruments"

# Filtres et tri en une requête fixe, entièrement paramétrée : un filtre nul ne restreint rien ;
# le tri choisit sa colonne et son sens par des CASE (aucun texte reçu n'entre dans le SQL)
LIST_FILTERS = """
    WHERE (CAST(:pattern AS text) IS NULL
           OR translate(lower(symbol), :accented, :plain) LIKE :pattern ESCAPE '\\'
           OR translate(lower(name), :accented, :plain) LIKE :pattern ESCAPE '\\'
           OR translate(lower(coalesce(history_symbol, '')), :accented, :plain)
              LIKE :pattern ESCAPE '\\'
           OR translate(lower(coalesce(attributes ->> 'isin', '')), :accented, :plain)
              LIKE :pattern ESCAPE '\\')
      AND (CAST(:asset_class AS text) IS NULL OR asset_class = :asset_class)
      AND (CAST(:market_code AS text) IS NULL OR market_code = :market_code)
      AND (CAST(:is_active AS boolean) IS NULL OR is_active = :is_active)
"""
LIST_ORDER = """
    ORDER BY
      CASE WHEN :sort = 'SYMBOL' AND :is_ascending THEN symbol END ASC,
      CASE WHEN :sort = 'SYMBOL' AND NOT :is_ascending THEN symbol END DESC,
      CASE WHEN :sort = 'NAME' AND :is_ascending THEN name END ASC,
      CASE WHEN :sort = 'NAME' AND NOT :is_ascending THEN name END DESC,
      CASE WHEN :sort = 'ASSET_CLASS' AND :is_ascending THEN asset_class END ASC,
      CASE WHEN :sort = 'ASSET_CLASS' AND NOT :is_ascending THEN asset_class END DESC,
      CASE WHEN :sort = 'MARKET' AND :is_ascending THEN market_code END ASC,
      CASE WHEN :sort = 'MARKET' AND NOT :is_ascending THEN market_code END DESC,
      CASE WHEN :sort = 'UPDATED' AND :is_ascending THEN updated_at END ASC,
      CASE WHEN :sort = 'UPDATED' AND NOT :is_ascending THEN updated_at END DESC,
      symbol ASC
    LIMIT :limit OFFSET :offset
"""
# Un export garde une taille raisonnable pour un tableur et pour la mémoire du service
MAX_EXPORTED_INSTRUMENTS = 10_000


@dataclass(frozen=True, slots=True)
class InstrumentListQuery:
    """Filtres et tri de la liste ; un texte est cherché dans le symbole, le nom, le symbole chez
    le fournisseur et l'ISIN, sans casse ni accents."""

    text: str | None = None
    asset_class: AssetClass | None = None
    market_code: str | None = None
    status: InstrumentStatusFilter = InstrumentStatusFilter.ALL
    sort: InstrumentSort = InstrumentSort.SYMBOL
    is_ascending: bool = True


@dataclass(frozen=True, slots=True)
class AdminInstrumentPage:
    items: list[AdminInstrument]
    page: int
    size: int
    total_count: int


@dataclass(frozen=True, slots=True)
class InstrumentChanges:
    """Ce qui se modifie : les informations descriptives, jamais les caractéristiques
    financières."""

    name: str
    description: str
    history_symbol: str | None
    descriptive: Mapping[str, str | None]
    sector: Sector | None = None


INSTRUMENT_QUERY = """
    SELECT symbol, name, asset_class, market_code, currency, tick_size, lot_size, description,
           history_symbol, attributes, sector, reference_price, is_active, version, updated_at
    FROM instruments
"""


class InstrumentAdminService:
    def __init__(self, engine: Engine, today: Callable[[], date]) -> None:
        self.engine = engine
        self.today = today

    def choices(self) -> InstrumentChoices:
        with self.engine.connect() as connection:
            names: dict[str, str] = {
                code: name
                for code, name in connection.execute(text("SELECT code, name FROM markets"))
            }
        return InstrumentChoices(
            markets={
                asset_class: [
                    MarketChoice(code, str(names.get(code, code)), MARKET_CURRENCY.get(code))
                    for code in codes
                ]
                for asset_class, codes in MARKETS_OF_CLASS.items()
            },
            pair_currencies=PAIR_CURRENCIES,
        )

    def page(self, query: InstrumentListQuery, page: int, size: int) -> AdminInstrumentPage:
        """Une page de la liste filtrée et triée par le serveur, et le nombre en tout. Le tri
        demandé, puis le symbole : deux instruments ex aequo gardent le même ordre d'une page à
        l'autre."""
        parameters = _list_parameters(query)
        with self.engine.connect() as connection:
            total = connection.execute(text(COUNT_QUERY + LIST_FILTERS), parameters).scalar_one()
            rows = connection.execute(
                text(INSTRUMENT_QUERY + LIST_FILTERS + LIST_ORDER),
                {**parameters, "limit": size, "offset": page * size},
            ).mappings()
            items = [_to_instrument(row) for row in rows]
        return AdminInstrumentPage(items, page, size, int(total))

    def export(self, query: InstrumentListQuery) -> list[AdminInstrument]:
        """Toute la liste filtrée, dans l'ordre du tri, {MAX_EXPORTED_INSTRUMENTS} au plus."""
        return self.page(query, 0, MAX_EXPORTED_INSTRUMENTS).items

    def instrument(self, symbol: str) -> AdminInstrument:
        return self._instrument(symbol)

    def create(
        self, instrument: NewInstrument, reference_price: Decimal | None, author: Author
    ) -> AdminInstrument:
        today = self.today()
        problem = instrument_problem(instrument, today)
        if problem is not None:
            raise RuleViolationError(problem.code, problem.detail)
        price = self._reference_price(instrument, reference_price, today)
        model, parameters = starting_model(instrument.asset_class, price)
        with self.engine.begin() as connection:
            if _find(connection, instrument.symbol, lock=False) is not None:
                raise ConflictError(
                    "INSTRUMENT_SYMBOL_TAKEN",
                    f"Un instrument porte déjà le symbole {instrument.symbol}.",
                )
            connection.execute(
                text(
                    """
                    INSERT INTO instruments
                        (symbol, name, asset_class, market_code, currency, tick_size, lot_size,
                         description, attributes, history_symbol, reference_price,
                         reference_price_as_of, reference_price_source, quote_provider,
                         quote_delay_minutes, sector, display_order, updated_by, updated_at)
                    VALUES (:symbol, :name, :asset_class, :market_code, :currency, :tick_size,
                            :lot_size, :description, CAST(:attributes AS jsonb),
                            :history_symbol, :reference_price, :today, :reference_source,
                            :quote_provider, :quote_delay_minutes, :sector,
                            (SELECT COALESCE(MAX(display_order), 0) + 1 FROM instruments
                             WHERE asset_class = :asset_class),
                            :user_id, :now)
                    """
                ),
                {
                    "symbol": instrument.symbol,
                    "name": instrument.name,
                    "asset_class": instrument.asset_class.value,
                    "market_code": instrument.market_code,
                    "currency": currency_of(instrument),
                    "tick_size": instrument.tick_size,
                    "lot_size": instrument.lot_size,
                    "description": instrument.description,
                    "attributes": json.dumps(attributes_of(instrument)),
                    "history_symbol": instrument.history_symbol,
                    "reference_price": price,
                    "reference_source": _reference_source(instrument.asset_class, today),
                    # Avec un symbole chez Yahoo, l'instrument suit ses cotations en Réel différé
                    "quote_provider": None
                    if instrument.history_symbol is None
                    else QuoteProvider.YAHOO_FINANCE.value,
                    "quote_delay_minutes": None
                    if instrument.history_symbol is None
                    else YAHOO_DELAY_MINUTES.get(instrument.market_code),
                    "sector": instrument.terms.sector.value
                    if instrument.asset_class is AssetClass.EQUITY and instrument.terms.sector
                    else None,
                    "today": today,
                    "user_id": author.user.user_id,
                    "now": author.now,
                },
            )
            connection.execute(
                text(
                    """
                    INSERT INTO simulation_parameters (symbol, model, parameters,
                        default_parameters, updated_by)
                    VALUES (:symbol, :model, CAST(:parameters AS jsonb),
                        CAST(:parameters AS jsonb), :user_id)
                    """
                ),
                {
                    "symbol": instrument.symbol,
                    "model": model.value,
                    "parameters": json.dumps(parameters),
                    "user_id": author.user.user_id,
                },
            )
            _rebuild_price_feed(connection)
            details = {
                "name": instrument.name,
                "assetClass": instrument.asset_class.value,
                "marketCode": instrument.market_code,
            }
            record_action(
                connection, author, CREATED, (AUDIT_TARGET_TYPE, instrument.symbol), details
            )
        # 5 ans d'historique synthétique, comme au premier démarrage (F-MKT-12)
        ensure_history(self.engine, today)
        return self._instrument(instrument.symbol)

    def update(
        self, symbol: str, changes: InstrumentChanges, expected_version: int, author: Author
    ) -> AdminInstrument:
        with self.engine.begin() as connection:
            current = _existing(connection, symbol, expected_version)
            allowed = DESCRIPTIVE_ATTRIBUTES[current.asset_class]
            attributes = dict(current.attributes)
            for name in allowed:
                value = changes.descriptive.get(name)
                if value:
                    attributes[name] = value
                else:
                    attributes.pop(name, None)
            sector = (
                changes.sector or current.sector
                if current.asset_class is AssetClass.EQUITY
                else None
            )
            details = _changes(current, changes, attributes, allowed)
            if sector != current.sector:
                details["sector"] = f"{_text(current.sector)} → {_text(sector)}"
            if details:
                connection.execute(
                    text(
                        """
                        UPDATE instruments
                        SET name = :name, description = :description,
                            history_symbol = :history_symbol,
                            -- La BCT garde le dinar ; sinon, Yahoo suit le symbole saisi
                            quote_provider = CASE
                                WHEN quote_provider = 'BCT' THEN 'BCT'
                                WHEN CAST(:history_symbol AS text) IS NULL THEN NULL
                                ELSE 'YAHOO_FINANCE' END,
                            quote_delay_minutes = CASE
                                WHEN quote_provider = 'BCT' THEN quote_delay_minutes
                                WHEN CAST(:history_symbol AS text) IS NULL THEN NULL
                                ELSE CAST(:yahoo_delay AS integer) END,
                            attributes = CAST(:attributes AS jsonb), sector = :sector,
                            version = version + 1,
                            updated_by = :user_id, updated_at = :now
                        WHERE symbol = :symbol
                        """
                    ),
                    {
                        "name": changes.name,
                        "description": changes.description,
                        "history_symbol": changes.history_symbol,
                        "yahoo_delay": YAHOO_DELAY_MINUTES.get(current.market_code),
                        "attributes": json.dumps(attributes),
                        "sector": None if sector is None else sector.value,
                        "user_id": author.user.user_id,
                        "now": author.now,
                        "symbol": symbol,
                    },
                )
                if "historySymbol" in details:
                    # Le mode Réel différé demande au fournisseur le nouveau symbole
                    _rebuild_price_feed(connection)
                record_action(connection, author, UPDATED, (AUDIT_TARGET_TYPE, symbol), details)
        return self._instrument(symbol)

    def set_active(
        self, symbol: str, is_active: bool, expected_version: int, author: Author
    ) -> AdminInstrument:
        """Archiver (`False`) retire l'instrument du catalogue et du fil des prix, sans rien
        supprimer ; réactiver le rend."""
        with self.engine.begin() as connection:
            current = _existing(connection, symbol, expected_version)
            if current.is_active != is_active:
                connection.execute(
                    text(
                        """
                        UPDATE instruments
                        SET is_active = :is_active, version = version + 1,
                            updated_by = :user_id, updated_at = :now
                        WHERE symbol = :symbol
                        """
                    ),
                    {
                        "is_active": is_active,
                        "user_id": author.user.user_id,
                        "now": author.now,
                        "symbol": symbol,
                    },
                )
                _rebuild_price_feed(connection)
                details = {"isActive": f"{_flag(current.is_active)} → {_flag(is_active)}"}
                record_action(
                    connection, author, STATUS_CHANGED, (AUDIT_TARGET_TYPE, symbol), details
                )
        return self._instrument(symbol)

    def _instrument(self, symbol: str) -> AdminInstrument:
        with self.engine.connect() as connection:
            instrument = _find(connection, symbol, lock=False)
        if instrument is None:
            raise InstrumentNotFoundError(symbol)
        return instrument

    def _reference_price(
        self, instrument: NewInstrument, entered: Decimal | None, today: date
    ) -> Decimal:
        """Prix de départ : saisi, sauf pour une obligation, dont le prix se déduit de la
        courbe des taux de sa devise (F-MKT-07)."""
        if instrument.asset_class is not AssetClass.BOND:
            if entered is None:
                raise RuleViolationError("REFERENCE_PRICE_REQUIRED", "Indiquez le prix de départ.")
            return entered.quantize(instrument.tick_size)
        curve = SimulationRepository(self.engine).latest_yield_curves().get(currency_of(instrument))
        if curve is None:
            raise RuleViolationError(
                "NO_YIELD_CURVE", "Aucune courbe des taux n'est simulée dans cette devise."
            )
        bond = FixedRateBond.from_attributes(attributes_of(instrument))

        def zero_rate(maturity: float) -> float:
            return nelson_siegel_yield(
                maturity, curve.level, curve.slope, curve.curvature, curve.decay_time
            )

        spread = float(instrument.terms.credit_spread_bps or 0)
        return round_to_tick(clean_price(bond, today, zero_rate, spread), instrument.tick_size)


def _reference_source(asset_class: AssetClass, today: date) -> str:
    """D'où vient le prix de départ, affiché sur la fiche de l'instrument."""
    day = today.strftime("%d/%m/%Y")
    if asset_class is AssetClass.BOND:
        return f"Calculé sur la courbe des taux le {day}, à l'ajout par l'administrateur"
    return f"Saisi par l'administrateur le {day}"


def _find(connection: Connection, symbol: str, *, lock: bool) -> AdminInstrument | None:
    query = INSTRUMENT_QUERY + " WHERE symbol = :symbol" + (" FOR UPDATE" if lock else "")
    row = connection.execute(text(query), {"symbol": symbol}).mappings().one_or_none()
    return None if row is None else _to_instrument(row)


def _existing(connection: Connection, symbol: str, expected_version: int) -> AdminInstrument:
    instrument = _find(connection, symbol, lock=True)
    if instrument is None:
        raise InstrumentNotFoundError(symbol)
    if instrument.version != expected_version:
        raise ConflictError(
            "INSTRUMENT_CHANGED",
            "L'instrument a été modifié entre-temps : rechargez la page, puis recommencez.",
        )
    return instrument


def _rebuild_price_feed(connection: Connection) -> None:
    connection.execute(
        text("UPDATE engine_settings SET parameters_version = parameters_version + 1 WHERE id = 1")
    )


def _to_instrument(row: RowMapping) -> AdminInstrument:
    tick_size = Decimal(row["tick_size"]).normalize()
    return AdminInstrument(
        symbol=row["symbol"],
        name=row["name"],
        asset_class=AssetClass(row["asset_class"]),
        market_code=row["market_code"],
        currency=row["currency"],
        tick_size=tick_size,
        lot_size=Decimal(row["lot_size"]).normalize(),
        description=row["description"],
        history_symbol=row["history_symbol"],
        attributes=dict(row["attributes"]),
        sector=Sector(row["sector"]) if row["sector"] is not None else None,
        # Au pas de cotation, comme toute cotation (88.40 et non 88.4)
        reference_price=Decimal(row["reference_price"]).quantize(tick_size),
        is_active=row["is_active"],
        version=row["version"],
        updated_at=row["updated_at"],
    )


def _changes(
    current: AdminInstrument,
    changes: InstrumentChanges,
    attributes: Mapping[str, object],
    allowed: tuple[str, ...],
) -> dict[str, str]:
    """Champs modifiés, « avant → après » : détails de l'action d'audit."""
    before = {
        "name": current.name,
        "description": current.description,
        "historySymbol": current.history_symbol,
        **{name: current.attributes.get(name) for name in allowed},
    }
    after = {
        "name": changes.name,
        "description": changes.description,
        "historySymbol": changes.history_symbol,
        **{name: attributes.get(name) for name in allowed},
    }
    return {
        name: f"{_text(before[name])} → {_text(after[name])}"
        for name in after
        if _text(before[name]) != _text(after[name])
    }


def _text(value: object) -> str:
    return NO_VALUE if value in (None, "") else str(value)


def _flag(is_active: bool) -> str:
    return "actif" if is_active else "archivé"


def _list_parameters(query: InstrumentListQuery) -> dict[str, object]:
    return {
        "accented": ACCENTED,
        "plain": PLAIN,
        "pattern": None if query.text is None else like_pattern(query.text),
        "asset_class": None if query.asset_class is None else query.asset_class.value,
        "market_code": query.market_code,
        "is_active": (
            None
            if query.status is InstrumentStatusFilter.ALL
            else query.status is InstrumentStatusFilter.ACTIVE
        ),
        "sort": query.sort.value,
        "is_ascending": query.is_ascending,
    }

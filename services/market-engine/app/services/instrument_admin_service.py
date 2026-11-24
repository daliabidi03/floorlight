"""Instruments gérés par l'administrateur (ADM-02, ADR-035).

Liste paginée, filtrée et triée par le serveur, et son export CSV (archivés compris, refonte 2
ADR-022 D11), correction des textes descriptifs, archivage et réactivation. Aucune création : un
instrument n'entre que par l'import du catalogue (`task data:catalogue`), avec ses sources.
Chaque action :
- est refusée si l'instrument a changé depuis sa lecture (version, 409) ;
- est inscrite dans la boîte d'envoi du journal d'audit, dans la même transaction ;
- fait reconstruire le fil des prix quand elle le concerne (version des paramètres).
"""

import json
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from enum import StrEnum

from sqlalchemy import Connection, Engine, RowMapping, text

from app.domain.decimals import without_trailing_zeros
from app.domain.instrument import AssetClass
from app.domain.sector_taxonomy import Sector
from app.domain.text_search import ACCENTED, PLAIN, like_pattern
from app.services.audit_outbox import Author, record_action
from app.services.errors import ConflictError, InstrumentNotFoundError

AUDIT_TARGET_TYPE = "INSTRUMENT"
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


@dataclass(frozen=True, slots=True)
class InstrumentChoices:
    """Les places de chaque classe d'actifs, pour filtrer la liste."""

    markets: dict[AssetClass, list[MarketChoice]]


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
    """Ce qui se modifie : les textes descriptifs, jamais les caractéristiques financières ni le
    symbole chez le fournisseur, qui décide d'où vient le cours (ADR-035)."""

    name: str
    description: str
    descriptive: Mapping[str, str | None]
    sector: Sector | None = None


INSTRUMENT_QUERY = """
    SELECT symbol, name, asset_class, market_code, currency, tick_size, lot_size, description,
           history_symbol, attributes, sector, reference_price, is_active, version, updated_at
    FROM instruments
"""


class InstrumentAdminService:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def choices(self) -> InstrumentChoices:
        """Les places réellement présentes dans le catalogue, classe par classe."""
        query = text(
            """
            SELECT DISTINCT instrument.asset_class, market.code, market.name
            FROM instruments AS instrument
            JOIN markets AS market ON market.code = instrument.market_code
            ORDER BY instrument.asset_class, market.name
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings().all()
        markets: dict[AssetClass, list[MarketChoice]] = {}
        for row in rows:
            choices = markets.setdefault(AssetClass(row["asset_class"]), [])
            choices.append(MarketChoice(row["code"], row["name"]))
        return InstrumentChoices(markets)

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
                            attributes = CAST(:attributes AS jsonb), sector = :sector,
                            version = version + 1,
                            updated_by = :user_id, updated_at = :now
                        WHERE symbol = :symbol
                        """
                    ),
                    {
                        "name": changes.name,
                        "description": changes.description,
                        "attributes": json.dumps(attributes),
                        "sector": None if sector is None else sector.value,
                        "user_id": author.user.user_id,
                        "now": author.now,
                        "symbol": symbol,
                    },
                )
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
    tick_size = without_trailing_zeros(Decimal(row["tick_size"]))
    return AdminInstrument(
        symbol=row["symbol"],
        name=row["name"],
        asset_class=AssetClass(row["asset_class"]),
        market_code=row["market_code"],
        currency=row["currency"],
        tick_size=tick_size,
        lot_size=without_trailing_zeros(Decimal(row["lot_size"])),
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
        **{name: current.attributes.get(name) for name in allowed},
    }
    after = {
        "name": changes.name,
        "description": changes.description,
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

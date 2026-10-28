"""Prépare le fil des prix : catalogue, paramètres et derniers prix connus."""

from collections.abc import Mapping
from datetime import datetime

import numpy as np
from sqlalchemy import Engine

from app.domain.engine_settings import EngineSettings
from app.domain.instrument import AssetClass
from app.domain.quote import DataSource, Quote
from app.services.candle_repository import CandleRepository
from app.services.catalogue_repository import CatalogueRepository
from app.services.correlation_repository import CorrelationRepository
from app.services.price_feed import PriceFeed
from app.services.simulation_factory import SimulationInputs, build_simulator
from app.services.simulation_repository import SimulationRepository

CURRENT_PRICE_SOURCES = (DataSource.SIMULATED, DataSource.REAL_DELAYED)


def build_price_feed(
    engine: Engine,
    settings: EngineSettings,
    latest_quotes: Mapping[str, Quote],
    now: datetime,
    seed: int | None,
    session_hours_override: bool | None,
) -> PriceFeed:
    catalogue = CatalogueRepository(engine)
    simulation = SimulationRepository(engine)
    instruments = catalogue.list_instruments()
    markets = {market.code: market for market in catalogue.list_markets()}
    parameters = simulation.model_parameters()
    # Reprise sur les prix actuels, simulés ou réels différés (le simulé continue alors sans
    # saut depuis le dernier prix réel) ; jamais sur un rejeu, dont les prix sont du passé.
    simulated_quotes = {
        symbol: quote
        for symbol, quote in latest_quotes.items()
        if quote.source in CURRENT_PRICE_SOURCES
    }
    # Reprise : le dernier prix publié, sinon la dernière bougie du mode Simulé, sinon le prix de
    # référence du catalogue.
    known_prices = {
        **simulation.reference_prices(),
        **CandleRepository(engine).last_live_closes(),
        **{symbol: quote.price for symbol, quote in simulated_quotes.items()},
    }
    starting_prices = {
        instrument.symbol: float(known_prices[instrument.symbol])
        for instrument in instruments
        if instrument.asset_class is not AssetClass.BOND
    }
    random = np.random.default_rng(seed)
    simulator = build_simulator(
        SimulationInputs(
            instruments=instruments,
            markets=markets,
            parameters=parameters,
            curves=simulation.latest_yield_curves(),
            curve_parameters=simulation.curve_parameters(),
            starting_prices=starting_prices,
            estimated_correlation=CorrelationRepository(engine).active(),
        ),
        random,
    )
    return PriceFeed(
        simulator=simulator,
        instruments=instruments,
        markets=markets,
        settings=settings,
        latest_quotes=simulated_quotes,
        average_daily_volumes={
            symbol: float(values.values.get("averageDailyVolume", 0))
            for symbol, values in parameters.items()
        },
        random=random,
        is_session_schedule_enforced=session_hours_override,
    )

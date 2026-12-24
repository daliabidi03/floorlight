"""Assemblage des routes : publiques par exception, protégées par défaut (ADR-005 §6).

- `public_router` : chaque route publique y est déclarée une à une : la santé, les places de
  cotation de la carte de la page d'accueil, sans aucun prix (EXT-11), et les démonstrations de
  la page d'accueil, sans cours de fournisseur (ADR-015), et le résumé des marchés d'un visiteur
  (ADR-022 D1).
- `protected_router` : tout le reste. Sa dépendance commune exige un jeton d'accès valide ;
  une route ajoutée ici est protégée sans rien écrire de plus.
- `internal_router` : les appels entre services (`/internal/v1/**`), avec le jeton de service ;
  le gateway ne les expose jamais (ADR-002 D2).

Le test `test_route_protection.py` parcourt toutes les routes : une route oubliée le fait échouer.
"""

from fastapi import APIRouter, Depends

from app.api import (
    access,
    admin_results,
    backtest_guide,
    backtests,
    candles,
    catalogue,
    curve_lab,
    economic_calendar,
    engine_settings,
    execution_parameters,
    fundamentals,
    game_room,
    game_room_admin,
    health,
    indicators,
    instrument_admin,
    internal_catalogue,
    internal_executions,
    internal_game_room,
    internal_history,
    internal_live_strategies,
    internal_news,
    internal_performance,
    internal_reports,
    internal_risk,
    internal_scenario_duels,
    islamic_screening,
    jobs,
    macro,
    market_opening,
    market_overview,
    market_pulse,
    market_status,
    model_parameters,
    my_analyses,
    news,
    news_feeds,
    option_lab,
    order_book,
    pairs_backtests,
    place_registry,
    place_registry_admin,
    placement,
    price_moves,
    public_catalogue,
    public_demo,
    public_game_room,
    public_logos,
    public_market,
    public_places,
    scenario_admin,
    scenarios,
    strategy_studies,
    structured_products,
    trading_guide,
)
from app.api.internal_access import INTERNAL_PREFIX, require_service_token
from floorlight_auth import AUTHENTICATION_RESPONSES, get_authenticated_user

public_router = APIRouter()
public_router.include_router(health.router)
public_router.include_router(public_places.router)
public_router.include_router(place_registry.router)
public_router.include_router(public_demo.router)
public_router.include_router(market_overview.public_router)
public_router.include_router(public_market.router)
public_router.include_router(public_game_room.router)
public_router.include_router(public_catalogue.router)
public_router.include_router(public_logos.router)

protected_router = APIRouter(
    dependencies=[Depends(get_authenticated_user)], responses=AUTHENTICATION_RESPONSES
)
protected_router.include_router(access.router)
protected_router.include_router(catalogue.router)
protected_router.include_router(market_status.router)
protected_router.include_router(market_opening.router)
protected_router.include_router(my_analyses.router)
protected_router.include_router(strategy_studies.router)
protected_router.include_router(curve_lab.router)
protected_router.include_router(islamic_screening.router)
protected_router.include_router(islamic_screening.admin_router)
protected_router.include_router(market_overview.router)
protected_router.include_router(market_pulse.router)
protected_router.include_router(candles.router)
protected_router.include_router(order_book.router)
protected_router.include_router(trading_guide.router)
protected_router.include_router(backtest_guide.router)
protected_router.include_router(engine_settings.router)
protected_router.include_router(model_parameters.router)
protected_router.include_router(execution_parameters.router)
protected_router.include_router(indicators.router)
protected_router.include_router(macro.router)
protected_router.include_router(economic_calendar.router)
protected_router.include_router(backtests.router)
protected_router.include_router(option_lab.router)
protected_router.include_router(structured_products.router)
protected_router.include_router(pairs_backtests.router)
protected_router.include_router(scenarios.router)
protected_router.include_router(game_room.router)
protected_router.include_router(placement.router)
protected_router.include_router(game_room_admin.router)
protected_router.include_router(scenario_admin.router)
protected_router.include_router(jobs.router)
protected_router.include_router(fundamentals.router)
protected_router.include_router(news.router)
protected_router.include_router(news_feeds.router)
protected_router.include_router(instrument_admin.router)
protected_router.include_router(place_registry_admin.router)
protected_router.include_router(admin_results.router)
protected_router.include_router(price_moves.router)

internal_router = APIRouter(
    prefix=INTERNAL_PREFIX,
    dependencies=[Depends(require_service_token)],
    include_in_schema=False,
)
internal_router.include_router(internal_catalogue.router)
internal_router.include_router(internal_reports.router)
internal_router.include_router(internal_scenario_duels.router)
internal_router.include_router(internal_game_room.router)
internal_router.include_router(internal_live_strategies.router)
internal_router.include_router(internal_executions.router)
internal_router.include_router(internal_history.router)
internal_router.include_router(internal_news.router)
internal_router.include_router(internal_risk.router)
internal_router.include_router(internal_performance.router)

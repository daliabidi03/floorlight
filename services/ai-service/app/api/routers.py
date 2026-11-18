"""Assemblage des routes : publiques par exception, protégées par défaut (ADR-005 §6).

- `public_router` : chaque route publique y est déclarée une à une (aujourd'hui : la santé).
- `protected_router` : tout le reste. Sa dépendance commune exige un jeton d'accès valide ;
  une route ajoutée ici est protégée sans rien écrire de plus.
- `internal_router` : les appels entre services (`/internal/v1/**`), avec le jeton de service ;
  jamais routés par le gateway (ADR-002 D2), absents du contrat public.

Le test `test_route_protection.py` parcourt toutes les routes : une route oubliée le fait échouer.
"""

from fastapi import APIRouter, Depends

from app.api import (
    access,
    admin_results,
    ai_datasets,
    ai_guide,
    asset_analyses,
    asset_scores,
    health,
    internal_embeddings,
    jobs,
    market_signals,
    models_guide,
    my_analyses,
    portfolio_recommendations,
    predictions,
    scenario_duels,
    sentiment,
    trading_agent,
    trend_models,
)
from app.api.internal_access import INTERNAL_PREFIX, require_service_token
from floorlight_auth import AUTHENTICATION_RESPONSES, get_authenticated_user

public_router = APIRouter()
public_router.include_router(health.router)

protected_router = APIRouter(
    dependencies=[Depends(get_authenticated_user)], responses=AUTHENTICATION_RESPONSES
)
protected_router.include_router(access.router)
protected_router.include_router(predictions.router)
protected_router.include_router(market_signals.router)
protected_router.include_router(ai_guide.router)
protected_router.include_router(models_guide.router)
protected_router.include_router(asset_scores.scores_router)
protected_router.include_router(asset_analyses.router)
protected_router.include_router(portfolio_recommendations.router)
protected_router.include_router(trading_agent.router)
protected_router.include_router(scenario_duels.router)
protected_router.include_router(trading_agent.models_router)
protected_router.include_router(sentiment.reading_router)
protected_router.include_router(sentiment.analysis_router)
protected_router.include_router(asset_scores.models_router)
protected_router.include_router(trend_models.router)
protected_router.include_router(ai_datasets.router)
protected_router.include_router(jobs.router)
protected_router.include_router(my_analyses.router)
protected_router.include_router(admin_results.router)

internal_router = APIRouter(
    prefix=INTERNAL_PREFIX,
    dependencies=[Depends(require_service_token)],
    include_in_schema=False,
)
internal_router.include_router(internal_embeddings.router)

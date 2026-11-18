"""Assemblage des routes : publiques par exception, protégées par défaut (ADR-005 §6).

- `public_router` : chaque route publique y est déclarée une à une (aujourd'hui : la santé).
- `protected_router` : tout le reste. Sa dépendance commune exige un jeton d'accès valide ;
  une route ajoutée ici est protégée sans rien écrire de plus.

Le test `test_route_protection.py` parcourt toutes les routes : une route oubliée le fait échouer.
"""

from fastapi import APIRouter, Depends

from app.api import (
    access,
    actuarial,
    admin_results,
    banks,
    crises,
    health,
    international_banks,
    jobs,
    published_stress_tests,
    stress_admin,
    stress_tests,
)
from floorlight_auth import AUTHENTICATION_RESPONSES, get_authenticated_user

public_router = APIRouter()
public_router.include_router(health.router)

protected_router = APIRouter(
    dependencies=[Depends(get_authenticated_user)], responses=AUTHENTICATION_RESPONSES
)
protected_router.include_router(access.router)
protected_router.include_router(banks.router)
protected_router.include_router(stress_tests.router)
protected_router.include_router(crises.router)
protected_router.include_router(international_banks.router)
protected_router.include_router(published_stress_tests.router)
protected_router.include_router(stress_admin.router)
protected_router.include_router(actuarial.router)
protected_router.include_router(jobs.router)
protected_router.include_router(admin_results.router)

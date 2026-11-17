"""Dépendances FastAPI : authentification (401) et permissions (403), vérifiées côté serveur.

Usage dans un service :
    install_authentication(app, AccessTokenVerifier(JwksKeyProvider(url)))
    router = APIRouter(dependencies=[Depends(get_authenticated_user)])

    @router.post("/stress-tests", dependencies=[Depends(require_permission("stress_test:run"))])
"""

import logging
from collections.abc import Callable
from typing import Annotated

from fastapi import Depends, FastAPI, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from floorlight_auth.errors import AuthenticationError, PermissionDeniedError
from floorlight_auth.problems import register_problem_handlers
from floorlight_auth.tokens import AccessTokenVerifier
from floorlight_auth.user import AuthenticatedUser

_logger = logging.getLogger(__name__)

# Lit l'en-tête `Authorization: Bearer <jeton>` et le déclare dans le contrat OpenAPI.
# auto_error=False : sans jeton, c'est notre 401 au format Problem Details qui répond.
_bearer_scheme = HTTPBearer(
    auto_error=False,
    scheme_name="bearerAuth",
    bearerFormat="JWT",
    description="Jeton d'accès émis par core-api (ES256, valable 15 minutes).",
)


def install_authentication(app: FastAPI, verifier: AccessTokenVerifier) -> None:
    """Rend le vérificateur disponible aux routes et branche les réponses 401, 403 et 503."""
    app.state.access_token_verifier = verifier
    register_problem_handlers(app)


def get_access_token_verifier(request: Request) -> AccessTokenVerifier:
    verifier: AccessTokenVerifier = request.app.state.access_token_verifier
    return verifier


def get_authenticated_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)],
    verifier: Annotated[AccessTokenVerifier, Depends(get_access_token_verifier)],
) -> AuthenticatedUser:
    """Appelant de la requête ; 401 si le jeton manque ou s'il est refusé.

    Fonction synchrone : FastAPI l'exécute dans un thread, la lecture du JWKS ne bloque donc
    pas les autres requêtes.
    """
    if credentials is None:
        raise AuthenticationError("en-tête Authorization: Bearer absent")
    return verifier.verify(credentials.credentials)


CurrentUser = Annotated[AuthenticatedUser, Depends(get_authenticated_user)]


def require_permission(permission: str) -> Callable[[AuthenticatedUser], AuthenticatedUser]:
    """Dépendance qui exige une permission (`ressource:action`, ADR-005 §4) ; 403 sinon."""

    def check_permission(user: CurrentUser) -> AuthenticatedUser:
        if not user.has_permission(permission):
            _logger.warning(
                "accès refusé", extra={"userId": str(user.user_id), "permission": permission}
            )
            raise PermissionDeniedError(permission)
        return user

    return check_permission


def require_any_permission(*permissions: str) -> Callable[[AuthenticatedUser], AuthenticatedUser]:
    """Dépendance qui exige l'une des permissions données (EXT-123) ; 403 sinon.

    Pour une lecture partagée par deux rôles qui n'ont pas la même permission : les scénarios et
    les seuils du stress testing se lisent avec `stress_test:run` (l'analyste) comme avec
    `stress_scenario:manage` (l'administration, qui les écrit).
    """
    if not permissions:
        raise ValueError("au moins une permission")

    def check_any_permission(user: CurrentUser) -> AuthenticatedUser:
        if not any(user.has_permission(permission) for permission in permissions):
            _logger.warning(
                "accès refusé",
                extra={"userId": str(user.user_id), "permission": " ou ".join(permissions)},
            )
            raise PermissionDeniedError(" ou ".join(permissions))
        return user

    return check_any_permission

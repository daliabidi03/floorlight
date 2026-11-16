"""Authentification et autorisation des services Python de Floorlight (SEC-02, SEC-06).

Vérifie le jeton d'accès émis par core-api (ES256, clés lues dans son JWKS) et fournit les
dépendances FastAPI `get_authenticated_user` (401) et `require_permission(...)` (403).
"""

from floorlight_auth.dependencies import (
    CurrentUser,
    get_access_token_verifier,
    get_authenticated_user,
    install_authentication,
    require_any_permission,
    require_permission,
)
from floorlight_auth.errors import (
    AuthenticationError,
    AuthenticationUnavailableError,
    PermissionDeniedError,
)
from floorlight_auth.problems import AUTHENTICATION_RESPONSES, PERMISSION_RESPONSES, ProblemDetail
from floorlight_auth.signing_keys import DEFAULT_JWKS_URL, JwksKeyProvider, SigningKeyProvider
from floorlight_auth.tokens import (
    CLOCK_SKEW_SECONDS,
    DEFAULT_AUDIENCE,
    DEFAULT_ISSUER,
    AccessTokenVerifier,
)
from floorlight_auth.user import AccountType, AuthenticatedUser

__all__ = [
    "AUTHENTICATION_RESPONSES",
    "CLOCK_SKEW_SECONDS",
    "DEFAULT_AUDIENCE",
    "DEFAULT_ISSUER",
    "DEFAULT_JWKS_URL",
    "PERMISSION_RESPONSES",
    "AccessTokenVerifier",
    "AccountType",
    "AuthenticatedUser",
    "AuthenticationError",
    "AuthenticationUnavailableError",
    "CurrentUser",
    "JwksKeyProvider",
    "PermissionDeniedError",
    "ProblemDetail",
    "SigningKeyProvider",
    "get_access_token_verifier",
    "get_authenticated_user",
    "install_authentication",
    "require_any_permission",
    "require_permission",
]

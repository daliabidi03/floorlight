"""Sécurité : vérification des jetons d'accès émis par core-api (SEC-06, ADR-005 §6)."""

from app.core.config import Settings
from floorlight_auth import AccessTokenVerifier, JwksKeyProvider


def build_access_token_verifier(settings: Settings) -> AccessTokenVerifier:
    """Vérificateur qui lit les clés publiques dans le JWKS de core-api, à la première requête."""
    return AccessTokenVerifier(
        JwksKeyProvider(settings.core_api_jwks_url),
        issuer=settings.jwt_issuer,
        audience=settings.jwt_audience,
    )

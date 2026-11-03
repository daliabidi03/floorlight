"""En-tête de cache des lectures publiques (ADR-029 D2) : le navigateur et tout cache partagé
gardent la réponse quelques secondes ou minutes, sans redemander au service."""

from fastapi import Response, params

# Ce qui suit les prix (cotations, listes de la page d'accueil)
PRICES_MAX_AGE_SECONDS = 15
# Ce qui change rarement (sources, fiches, calendriers)
REFERENCE_MAX_AGE_SECONDS = 300


def cached_publicly(max_age_seconds: int) -> params.Depends:
    """Dépendance d'une route publique : `Cache-Control: public, max-age=…` sur sa réponse."""

    def set_cache_header(response: Response) -> None:
        response.headers["Cache-Control"] = f"public, max-age={max_age_seconds}"

    return params.Depends(set_cache_header)

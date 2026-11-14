"""Erreurs métier du service, traduites en réponses Problem Details par `app/api/problems.py`."""


class ServiceError(Exception):
    """Erreur expliquée à l'utilisateur : un code stable et une phrase en français."""

    status = 400
    title = "Requête refusée"

    def __init__(self, code: str, detail: str) -> None:
        super().__init__(detail)
        self.code = code
        self.detail = detail


class NotFoundError(ServiceError):
    status = 404
    title = "Introuvable"


class UnavailableError(ServiceError):
    """Une source dont le service dépend ne répond pas : réessayer plus tard."""

    status = 503
    title = "Service momentanément indisponible"


class ServiceTokenError(ServiceError):
    """Appel interne sans le jeton de service attendu (ADR-002 D10)."""

    status = 401
    title = "Appel interne refusé"


class ServiceTokenNotConfiguredError(ServiceError):
    """Le jeton de service n'est pas configuré : les appels internes sont impossibles."""

    status = 503
    title = "Service non configuré"

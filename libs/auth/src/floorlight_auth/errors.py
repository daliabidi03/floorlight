"""Erreurs d'authentification et d'autorisation.

Leur message est une raison technique destinée au journal. Le client reçoit toujours un
message fixe en français (voir `problems.py`) : on ne lui dit pas pourquoi son jeton est refusé.
"""


class AuthenticationError(Exception):
    """Jeton absent, mal formé, expiré, mal signé ou destiné à un autre service : réponse 401."""


class AuthenticationUnavailableError(Exception):
    """Les clés publiques de core-api ne peuvent pas être lues pour l'instant : réponse 503."""


class PermissionDeniedError(Exception):
    """Utilisateur authentifié, mais sans la permission demandée : réponse 403."""

    def __init__(self, permission: str) -> None:
        super().__init__(f"permission manquante : {permission}")
        self.permission = permission

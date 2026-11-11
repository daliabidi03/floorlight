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


class RuleViolationError(ServiceError):
    """La demande est bien formée mais enfreint une règle métier."""

    status = 422
    title = "Règle non respectée"


class InstrumentNotFoundError(NotFoundError):
    def __init__(self, symbol: str) -> None:
        super().__init__("INSTRUMENT_NOT_FOUND", f"Aucun instrument ne porte le symbole {symbol}.")


class ConflictError(ServiceError):
    """La ressource a changé depuis sa lecture : relire, puis recommencer."""

    status = 409
    title = "Conflit"


class ServiceTokenError(ServiceError):
    """Appel interne sans le jeton de service attendu (ADR-002 D10)."""

    status = 401
    title = "Appel interne refusé"


class ServiceTokenNotConfiguredError(ServiceError):
    """Le jeton de service n'est pas configuré : les appels internes sont impossibles."""

    status = 503
    title = "Service non configuré"


class QuoteReservedError(ServiceError):
    """Cours d'un fournisseur tiers dont les conditions interdisent l'affichage à un visiteur
    (ADR-010 D2, ADR-029 D3)."""

    status = 403
    title = "Réservé aux inscrits"

    def __init__(self, symbol: str) -> None:
        super().__init__(
            "QUOTE_RESERVED",
            f"Les cours de {symbol} viennent d'un fournisseur dont les conditions ne permettent "
            "pas de les afficher à un visiteur : connectez-vous pour les voir.",
        )


class PriceUnavailableError(ServiceError):
    """Aucune cotation encore publiée pour l'instrument : rien autour de quoi bâtir le carnet."""

    status = 503
    title = "Cours indisponible"

    def __init__(self, symbol: str) -> None:
        super().__init__(
            "PRICE_UNAVAILABLE",
            f"Aucun cours n'est encore publié pour {symbol} : le carnet se construit autour du "
            "dernier prix. Réessayez dans un instant.",
        )

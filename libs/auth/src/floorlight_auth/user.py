"""Utilisateur authentifié, tel que son jeton d'accès le décrit (ADR-005 §1 et §4)."""

from dataclasses import dataclass
from enum import StrEnum
from uuid import UUID


class AccountType(StrEnum):
    """Type de compte (CTX-01) : collaborateur interne ou client de l'expert financier."""

    COLLABORATOR = "COLLABORATOR"
    CLIENT = "CLIENT"


@dataclass(frozen=True, slots=True)
class AuthenticatedUser:
    """Appelant d'une requête, lu dans un jeton vérifié. Aucune donnée personnelle (SEC-05)."""

    user_id: UUID
    roles: frozenset[str]
    permissions: frozenset[str]
    account_type: AccountType

    def has_permission(self, permission: str) -> bool:
        """Vrai si l'un des rôles de l'utilisateur accorde cette permission (`ressource:action`)."""
        return permission in self.permissions

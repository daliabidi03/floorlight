"""Schéma de la réponse de `GET /access`."""

from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from floorlight_auth import AccountType


class AccessResponse(BaseModel):
    """Ce que le service a lu dans le jeton d'accès de l'appelant, après l'avoir vérifié."""

    # Noms en camelCase dans le JSON (userId, accountType), comme le reste de l'API.
    model_config = ConfigDict(alias_generator=to_camel, validate_by_name=True)

    service: str = Field(examples=["market-engine"])
    user_id: UUID = Field(description="Identifiant de l'utilisateur (revendication sub du jeton)")
    roles: list[str] = Field(description="Rôles, triés", examples=[["TRADER"]])
    permissions: list[str] = Field(
        description="Permissions accordées par ces rôles, triées",
        examples=[["market:read", "order:place"]],
    )
    account_type: AccountType = Field(description="Collaborateur interne ou client (CTX-01)")

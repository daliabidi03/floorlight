"""Cas d'usage « accès » : l'appelant tel que le service le voit, une fois son jeton vérifié."""

from app.schemas.access import AccessResponse
from floorlight_auth import AuthenticatedUser


def describe_access(service_name: str, user: AuthenticatedUser) -> AccessResponse:
    return AccessResponse(
        service=service_name,
        user_id=user.user_id,
        roles=sorted(user.roles),
        permissions=sorted(user.permissions),
        account_type=user.account_type,
    )

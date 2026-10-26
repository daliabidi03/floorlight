"""Schéma de la réponse de `GET /health`."""

from typing import Literal

from pydantic import BaseModel, Field

ComponentStatus = Literal["UP", "DOWN"]


class HealthResponse(BaseModel):
    status: ComponentStatus = Field(description="UP si le service et ses dépendances répondent")
    service: str = Field(examples=["market-engine"])
    version: str = Field(examples=["0.1.0"])
    checks: dict[str, ComponentStatus] = Field(
        description="État de chaque dépendance", examples=[{"database": "UP"}]
    )

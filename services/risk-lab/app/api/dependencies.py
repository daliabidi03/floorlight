"""Dépendances FastAPI partagées par les routes : elles lisent ce que `create_app` a préparé."""

from typing import Annotated

from fastapi import Depends, Request

from app.core.config import Settings
from app.core.database import DatabaseProbe


def get_app_settings(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


def get_database_probe(request: Request) -> DatabaseProbe:
    probe: DatabaseProbe = request.app.state.database_probe
    return probe


AppSettings = Annotated[Settings, Depends(get_app_settings)]
Database = Annotated[DatabaseProbe, Depends(get_database_probe)]

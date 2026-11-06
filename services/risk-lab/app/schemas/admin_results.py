"""Un résultat, vu par l'administration (ADM-08)."""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class ResultSummaryResponse(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    id: UUID
    kind_label: str
    name: str
    owner_id: UUID
    created_at: datetime

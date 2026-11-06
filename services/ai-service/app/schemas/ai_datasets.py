"""Contrats de « Données IA » (ADM-04, ADR-028 D14)."""

from datetime import date, datetime

from pydantic import Field

from app.domain.ai_datasets import MIN_REASON_LENGTH, AiDataset, DatasetSource, DatasetState
from app.schemas.trend import CamelModel


class DatasetUsageRequest(CamelModel):
    is_used: bool
    reason: str = Field(
        min_length=MIN_REASON_LENGTH, max_length=300, description="Pourquoi cette décision"
    )


class DatasetSourceResponse(CamelModel):
    name: str
    url: str | None
    licence: str
    retrieved_at: datetime | None = Field(description="Date de récupération des données")
    rows: int | None = Field(description="Lignes venues de cette source, si elles se comptent")


class AiDatasetResponse(CamelModel):
    code: str
    name: str
    kind: str
    purpose: str
    transformation: str
    used_by: list[str]
    rows: int | None
    rows_unit: str | None = Field(examples=["séances"])
    first_day: date | None
    last_day: date | None
    updated_at: datetime | None = Field(description="Dernière mise à jour connue")
    fingerprint: str | None = Field(description="Empreinte du fichier, ou révision figée")
    sources: list[DatasetSourceResponse]
    notes: list[str] = Field(description="Ce qu'un administrateur doit vérifier")
    state: DatasetState
    can_be_excluded: bool
    exclusion_reason: str | None
    decided_at: datetime | None


def _to_source(source: DatasetSource) -> DatasetSourceResponse:
    return DatasetSourceResponse(
        name=source.name,
        url=source.url,
        licence=source.licence,
        retrieved_at=source.retrieved_at,
        rows=source.rows,
    )


def to_dataset_response(dataset: AiDataset) -> AiDatasetResponse:
    definition, facts, setting = dataset.definition, dataset.facts, dataset.setting
    return AiDatasetResponse(
        code=definition.code,
        name=definition.name,
        kind=definition.kind,
        purpose=definition.purpose,
        transformation=definition.transformation,
        used_by=list(definition.used_by),
        rows=facts.rows,
        rows_unit=definition.rows_unit,
        first_day=facts.first_day,
        last_day=facts.last_day,
        updated_at=facts.updated_at,
        fingerprint=facts.fingerprint,
        sources=[_to_source(source) for source in facts.sources],
        notes=facts.notes,
        state=dataset.state,
        can_be_excluded=definition.can_be_excluded,
        exclusion_reason=setting.reason if setting is not None and not setting.is_used else None,
        decided_at=setting.updated_at if setting is not None else None,
    )

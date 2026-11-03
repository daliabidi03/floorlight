"""Contrat d'un calcul long d'ai-service (ADR-002 D8), comme chez market-engine."""

from datetime import datetime
from uuid import UUID

from pydantic import Field

from app.schemas.trend import CamelModel
from floorlight_jobs import Job, JobStatus


class JobResponse(CamelModel):
    """Un calcul long : suivi en direct sur `/user/queue/jobs`, ou relu ici."""

    job_id: UUID
    kind: str = Field(examples=["trend_training"])
    status: JobStatus
    progress: int = Field(ge=0, le=100)
    message: str = Field(
        description="Étape en cours, en français", examples=["Validation walk-forward : LSTM"]
    )
    result_id: UUID | None = Field(description="Le résultat (ex. la version du modèle), si réussi")
    error: str | None = Field(description="Ce qui a échoué, expliqué, si le calcul a échoué")
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None


def to_job_response(job: Job) -> JobResponse:
    return JobResponse(
        job_id=job.id,
        kind=job.kind,
        status=job.status,
        progress=job.progress,
        message=job.message,
        result_id=job.result_id,
        error=job.error,
        created_at=job.created_at,
        started_at=job.started_at,
        finished_at=job.finished_at,
    )

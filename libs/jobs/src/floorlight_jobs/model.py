"""Un job : un calcul long demandé par un utilisateur, et où il en est."""

from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum
from typing import Any
from uuid import UUID


class JobStatus(StrEnum):
    """`QUEUED` → `RUNNING` → `SUCCEEDED` | `FAILED` | `CANCELLED`."""

    QUEUED = "QUEUED"
    RUNNING = "RUNNING"
    SUCCEEDED = "SUCCEEDED"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"

    @property
    def is_finished(self) -> bool:
        return self in (JobStatus.SUCCEEDED, JobStatus.FAILED, JobStatus.CANCELLED)


@dataclass(frozen=True, slots=True)
class Job:
    """- `progress` : de 0 à 100 ; `message` : l'étape en cours, en français simple ;
    - `result_id` : le résultat enregistré par le calcul (ex. le backtest), une fois réussi ;
    - `error` : ce qui s'est mal passé, dit à l'utilisateur, si le job a échoué."""

    id: UUID
    owner_id: UUID
    kind: str
    status: JobStatus
    progress: int
    message: str
    parameters: dict[str, Any]
    result_id: UUID | None
    error: str | None
    is_cancel_requested: bool
    created_at: datetime
    started_at: datetime | None
    heartbeat_at: datetime | None
    finished_at: datetime | None

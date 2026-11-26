"""Les versions du modèle commun du score des actifs (table `asset_score_models`, ADR-028 D9)."""

import json
from dataclasses import asdict
from uuid import UUID

from sqlalchemy import Connection, Engine, RowMapping, text

from app.domain.asset_score_model import AssetScoreMeasures, AssetScoreVersion
from app.domain.training_data import DataSourceInfo

# L'active et les 3 versions les plus récentes restent listées (EXT-242)
KEPT_OLDER_VERSIONS = 3

COLUMNS = """
    id, version, is_active, scores, risk_importance, return_importance, symbols, data_sources,
    has_synthetic_days, first_day, last_day, first_test_day, last_test_day, seed, mlflow_run_id,
    trained_by, trained_at
"""


def _version(row: RowMapping) -> AssetScoreVersion:
    return AssetScoreVersion(
        id=row["id"],
        version=row["version"],
        is_active=row["is_active"],
        scores=AssetScoreMeasures(**row["scores"]),
        risk_importance=dict(row["risk_importance"]),
        return_importance=dict(row["return_importance"]),
        symbols=list(row["symbols"]),
        data_sources=[DataSourceInfo(**source) for source in row["data_sources"]],
        has_synthetic_days=row["has_synthetic_days"],
        first_day=row["first_day"],
        last_day=row["last_day"],
        first_test_day=row["first_test_day"],
        last_test_day=row["last_test_day"],
        seed=row["seed"],
        mlflow_run_id=row["mlflow_run_id"],
        trained_by=row["trained_by"],
        trained_at=row["trained_at"],
    )


class AssetScoreRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def next_version(self, connection: Connection) -> int:
        version: int = connection.execute(
            text("SELECT coalesce(max(version), 0) + 1 FROM asset_score_models")
        ).scalar_one()
        return version

    def has_active(self, connection: Connection) -> bool:
        return (
            connection.execute(text("SELECT 1 FROM asset_score_models WHERE is_active")).first()
            is not None
        )

    def insert(self, connection: Connection, model: AssetScoreVersion) -> None:
        values = asdict(model)
        values["scores"] = json.dumps(asdict(model.scores))
        values["risk_importance"] = json.dumps(model.risk_importance)
        values["return_importance"] = json.dumps(model.return_importance)
        values["symbols"] = json.dumps(model.symbols)
        values["data_sources"] = json.dumps([asdict(source) for source in model.data_sources])
        connection.execute(
            text(
                f"""
                INSERT INTO asset_score_models ({COLUMNS})
                VALUES (:id, :version, :is_active, CAST(:scores AS jsonb),
                        CAST(:risk_importance AS jsonb), CAST(:return_importance AS jsonb),
                        CAST(:symbols AS jsonb), CAST(:data_sources AS jsonb),
                        :has_synthetic_days, :first_day, :last_day, :first_test_day,
                        :last_test_day, :seed, :mlflow_run_id, :trained_by, :trained_at)
                """  # noqa: S608 : liste de colonnes constante, valeurs en paramètres
            ),
            values,
        )

    def _one(self, condition: str, parameters: dict[str, UUID]) -> AssetScoreVersion | None:
        with self.engine.connect() as connection:
            row = (
                connection.execute(
                    text(f"SELECT {COLUMNS} FROM asset_score_models WHERE {condition}"),  # noqa: S608
                    parameters,
                )
                .mappings()
                .first()
            )
        return None if row is None else _version(row)

    def find(self, model_id: UUID) -> AssetScoreVersion | None:
        return self._one("id = :id", {"id": model_id})

    def latest(self) -> AssetScoreVersion | None:
        """La version la plus récente, active ou non ; nulle si aucune n'existe."""
        query = text(f"SELECT {COLUMNS} FROM asset_score_models ORDER BY version DESC LIMIT 1")  # noqa: S608
        with self.engine.connect() as connection:
            row = connection.execute(query).mappings().one_or_none()
        return None if row is None else _version(row)

    def active(self) -> AssetScoreVersion | None:
        return self._one("is_active", {})

    def list_all(self) -> list[AssetScoreVersion]:
        with self.engine.connect() as connection:
            rows = (
                connection.execute(
                    text(
                        f"SELECT {COLUMNS} FROM asset_score_models "  # noqa: S608
                        "WHERE archived_at IS NULL OR is_active ORDER BY version DESC"
                    )
                )
                .mappings()
                .all()
            )
        return [_version(row) for row in rows]

    def archive_older(self, connection: Connection) -> None:
        """Garde l'active et les 3 versions non actives les plus récentes ; les autres sont
        archivées, jamais supprimées (EXT-242)."""
        connection.execute(
            text(
                """
                UPDATE asset_score_models SET archived_at = now()
                WHERE archived_at IS NULL AND NOT is_active
                  AND id NOT IN (
                      SELECT id FROM asset_score_models WHERE NOT is_active
                      ORDER BY version DESC LIMIT :kept
                  )
                """
            ),
            {"kept": KEPT_OLDER_VERSIONS},
        )

    def activate(self, connection: Connection, model: AssetScoreVersion) -> None:
        """La version devient la seule active (dans la transaction en cours)."""
        connection.execute(text("UPDATE asset_score_models SET is_active = false WHERE is_active"))
        connection.execute(
            text("UPDATE asset_score_models SET is_active = true WHERE id = :id"),
            {"id": model.id},
        )

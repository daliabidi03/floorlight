"""Les versions entraînées de la prédiction de tendance (table `trend_models`, ADR-028 D2)."""

import json
from dataclasses import asdict
from uuid import UUID

from sqlalchemy import Connection, Engine, RowMapping, text

from app.domain.training_data import DataSourceInfo
from app.domain.trend_model import AlgorithmScores, SentimentComparison, TrendModelVersion

COLUMNS = """
    id, symbol, version, is_active, chosen_algorithm, scores, global_importance, data_sources,
    has_synthetic_days, first_day, last_day, first_test_day, last_test_day, seed, mlflow_run_id,
    trained_by, trained_at, sentiment_comparison
"""


def _comparison(values: dict[str, float] | None) -> SentimentComparison | None:
    return None if values is None else SentimentComparison(**values)  # type: ignore[arg-type]


def _version(row: RowMapping) -> TrendModelVersion:
    return TrendModelVersion(
        id=row["id"],
        symbol=row["symbol"],
        version=row["version"],
        is_active=row["is_active"],
        chosen_algorithm=row["chosen_algorithm"],
        scores=[AlgorithmScores(**scores) for scores in row["scores"]],
        global_importance=dict(row["global_importance"]),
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
        sentiment_comparison=_comparison(row["sentiment_comparison"]),
    )


class TrendModelRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def next_version(self, connection: Connection, symbol: str) -> int:
        version: int = connection.execute(
            text("SELECT coalesce(max(version), 0) + 1 FROM trend_models WHERE symbol = :symbol"),
            {"symbol": symbol},
        ).scalar_one()
        return version

    def has_active(self, connection: Connection, symbol: str) -> bool:
        return (
            connection.execute(
                text("SELECT 1 FROM trend_models WHERE symbol = :symbol AND is_active"),
                {"symbol": symbol},
            ).first()
            is not None
        )

    def insert(self, connection: Connection, model: TrendModelVersion) -> None:
        values = asdict(model)
        values["scores"] = json.dumps([asdict(scores) for scores in model.scores])
        values["global_importance"] = json.dumps(model.global_importance)
        values["data_sources"] = json.dumps([asdict(source) for source in model.data_sources])
        comparison = model.sentiment_comparison
        values["sentiment_comparison"] = (
            None if comparison is None else json.dumps(asdict(comparison))
        )
        connection.execute(
            text(
                f"""
                INSERT INTO trend_models ({COLUMNS})
                VALUES (:id, :symbol, :version, :is_active, :chosen_algorithm,
                        CAST(:scores AS jsonb), CAST(:global_importance AS jsonb),
                        CAST(:data_sources AS jsonb), :has_synthetic_days,
                        :first_day, :last_day, :first_test_day, :last_test_day, :seed,
                        :mlflow_run_id, :trained_by, :trained_at,
                        CAST(:sentiment_comparison AS jsonb))
                """  # noqa: S608 : liste de colonnes constante, valeurs en paramètres
            ),
            values,
        )

    def find(self, model_id: UUID) -> TrendModelVersion | None:
        with self.engine.connect() as connection:
            row = (
                connection.execute(
                    text(f"SELECT {COLUMNS} FROM trend_models WHERE id = :id"),  # noqa: S608
                    {"id": model_id},
                )
                .mappings()
                .first()
            )
        return None if row is None else _version(row)

    def active(self, symbol: str) -> TrendModelVersion | None:
        with self.engine.connect() as connection:
            row = (
                connection.execute(
                    text(
                        f"SELECT {COLUMNS} FROM trend_models "  # noqa: S608
                        "WHERE symbol = :symbol AND is_active"
                    ),
                    {"symbol": symbol},
                )
                .mappings()
                .first()
            )
        return None if row is None else _version(row)

    def list_all(self) -> list[TrendModelVersion]:
        """Toutes les versions, par instrument puis de la plus récente à la plus ancienne."""
        with self.engine.connect() as connection:
            rows = (
                connection.execute(
                    text(
                        f"SELECT {COLUMNS} FROM trend_models "  # noqa: S608
                        "ORDER BY symbol, version DESC"
                    )
                )
                .mappings()
                .all()
            )
        return [_version(row) for row in rows]

    def activate(self, connection: Connection, model: TrendModelVersion) -> None:
        """La version devient la seule active de son instrument (dans la transaction en cours)."""
        connection.execute(
            text("UPDATE trend_models SET is_active = false WHERE symbol = :symbol AND is_active"),
            {"symbol": model.symbol},
        )
        connection.execute(
            text("UPDATE trend_models SET is_active = true WHERE id = :id"), {"id": model.id}
        )

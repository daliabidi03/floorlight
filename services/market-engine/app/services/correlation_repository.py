"""Matrices de corrélation estimées (table `correlation_matrices`) : une seule active à la fois."""

import json

import numpy as np
from sqlalchemy import Engine, text

from app.domain.correlation_estimate import CorrelationEstimate


class CorrelationRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def save_active(self, estimate: CorrelationEstimate) -> None:
        """Enregistre l'estimation, seule active ; les anciennes restent consultables."""
        with self.engine.begin() as connection:
            connection.execute(text("UPDATE correlation_matrices SET is_active = false"))
            connection.execute(
                text(
                    """
                    INSERT INTO correlation_matrices
                        (drivers, matrix, estimated_from, estimated_to, observations)
                    VALUES (CAST(:drivers AS jsonb), CAST(:matrix AS jsonb), :first_day,
                            :last_day, :observations)
                    """
                ),
                {
                    "drivers": json.dumps(estimate.drivers),
                    # Valeurs complètes (pas d'arrondi) : la matrice relue reste définie positive.
                    "matrix": json.dumps(estimate.matrix.tolist()),
                    "first_day": estimate.first_day,
                    "last_day": estimate.last_day,
                    "observations": estimate.observations,
                },
            )

    def active(self) -> CorrelationEstimate | None:
        query = text(
            """
            SELECT drivers, matrix, estimated_from, estimated_to, observations
            FROM correlation_matrices
            WHERE is_active
            ORDER BY id DESC
            LIMIT 1
            """
        )
        with self.engine.connect() as connection:
            row = connection.execute(query).mappings().first()
        if row is None:
            return None
        return CorrelationEstimate(
            drivers=list(row["drivers"]),
            matrix=np.array(row["matrix"], dtype=np.float64),
            first_day=row["estimated_from"],
            last_day=row["estimated_to"],
            observations=row["observations"],
        )

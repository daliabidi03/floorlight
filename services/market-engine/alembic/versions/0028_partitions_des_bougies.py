"""Partitionnement des bougies par période (étape E, ADR-018 D2).

Révision : 0028
Précédente : 0027
Créée le : 2026-10-30

- `candles` devient une table partitionnée par `open_time` (UTC) :
  - une partition par mois à partir de janvier 2026, créées trois mois à l'avance (le fil des prix
    appelle `extend_monthly_partitions` chaque heure) ;
  - une partition par année de 2007 à 2025, pour l'historique figé. Mesuré sur 1,8 million de
    bougies : avec une partition par mois depuis 2007 (242 partitions), la lecture des clôtures du
    risque passait de 15 à 546 ms ; avec celles-ci (33 partitions), 15 ms (ADR-018) ;
  - une partition pour tout ce qui précède 2007, et une partition par défaut qui ne doit rien
    recevoir.
- Les bougies existantes sont recopiées telles quelles, puis l'ancienne table est retirée.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0028"
down_revision: str | None = "0027"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

FIRST_YEARLY_PARTITION = 2007
FIRST_MONTHLY_YEAR = 2026
COPY_INTO_PARTITIONED = """
    INSERT INTO candles (symbol, timeframe, series, open_time, open, high, low, close, volume,
                         source)
    SELECT symbol, timeframe, series, open_time, open, high, low, close, volume, source
    FROM candles_before_partitioning
"""
COPY_BACK_TO_PLAIN = """
    INSERT INTO candles (symbol, timeframe, series, open_time, open, high, low, close, volume,
                         source)
    SELECT symbol, timeframe, series, open_time, open, high, low, close, volume, source
    FROM candles_partitioned
"""


def _candles_table(name: str, partitioned: bool) -> str:
    """La table des bougies (migrations 0004 et 0010), partitionnée ou non."""
    suffix = " PARTITION BY RANGE (open_time)" if partitioned else ""
    return f"""
        CREATE TABLE {name} (
            symbol    text NOT NULL REFERENCES instruments (symbol),
            timeframe text NOT NULL
                CONSTRAINT candles_timeframe_check CHECK (timeframe IN ('M1', 'M5', 'H1', 'D1')),
            series    text NOT NULL
                CONSTRAINT candles_series_check
                CHECK (series IN ('LIVE', 'HISTORICAL', 'REPLAY', 'REAL')),
            open_time timestamptz NOT NULL,
            open      numeric(24, 10) NOT NULL,
            high      numeric(24, 10) NOT NULL,
            low       numeric(24, 10) NOT NULL,
            close     numeric(24, 10) NOT NULL,
            volume    bigint NOT NULL DEFAULT 0 CONSTRAINT candles_volume_check CHECK (volume >= 0),
            source    text NOT NULL REFERENCES data_sources (code),
            CONSTRAINT {name}_pkey PRIMARY KEY (symbol, timeframe, series, open_time),
            CONSTRAINT candles_check
                CHECK (low <= open AND low <= close AND high >= open AND high >= close)
        ){suffix}
    """


def upgrade() -> None:
    # Les partitions mensuelles manquantes d'une table, du mois de first_month au mois de through
    op.execute(
        """
        CREATE FUNCTION market.create_monthly_partitions(parent regclass, first_month date,
                                                         through date)
            RETURNS integer
            LANGUAGE plpgsql AS
        $$
        DECLARE
            parent_name text := (SELECT relname FROM pg_class WHERE oid = parent);
            month       date := date_trunc('month', first_month)::date;
            partition   text;
            created     integer := 0;
        BEGIN
            WHILE month <= through LOOP
                partition := format('%s_%s', parent_name, to_char(month, 'YYYY_MM'));
                IF to_regclass(format('market.%I', partition)) IS NULL THEN
                    BEGIN
                        EXECUTE format(
                            'CREATE TABLE market.%I PARTITION OF %s FOR VALUES FROM (%L) TO (%L)',
                            partition, parent,
                            to_char(month, 'YYYY-MM-DD') || ' 00:00:00+00',
                            to_char(month + interval '1 month', 'YYYY-MM-DD') || ' 00:00:00+00');
                        created := created + 1;
                    EXCEPTION
                        WHEN check_violation THEN
                            -- Des bougies de ce mois sont déjà dans la partition par défaut : le
                            -- mois y reste, et la supervision le signale (ADR-018 D4)
                            RAISE WARNING 'Partition % non créée : des lignes de ce mois sont '
                                'dans la partition par défaut', partition;
                    END;
                END IF;
                month := (month + interval '1 month')::date;
            END LOOP;
            RETURN created;
        END;
        $$
        """
    )
    # Les mois de janvier 2026 (FIRST_MONTHLY_YEAR) au mois de through
    op.execute(
        """
        CREATE FUNCTION market.extend_monthly_partitions(through date)
            RETURNS integer
            LANGUAGE sql AS
        $$
        SELECT market.create_monthly_partitions('market.candles', DATE '2026-01-01', through);
        $$
        """
    )

    # L'ancienne table cède son nom et sa clé primaire à la table partitionnée
    op.execute("ALTER TABLE candles RENAME TO candles_before_partitioning")
    op.execute(
        "ALTER TABLE candles_before_partitioning "
        "RENAME CONSTRAINT candles_pkey TO candles_before_partitioning_pkey"
    )
    op.execute(_candles_table("candles", partitioned=True))
    op.execute(
        "CREATE TABLE candles_before_2007 PARTITION OF candles "
        f"FOR VALUES FROM (MINVALUE) TO ('{FIRST_YEARLY_PARTITION}-01-01 00:00:00+00')"
    )
    for year in range(FIRST_YEARLY_PARTITION, FIRST_MONTHLY_YEAR):
        op.execute(
            f"CREATE TABLE candles_{year} PARTITION OF candles "
            f"FOR VALUES FROM ('{year}-01-01 00:00:00+00') TO ('{year + 1}-01-01 00:00:00+00')"
        )
    op.execute("CREATE TABLE candles_default PARTITION OF candles DEFAULT")
    # Les mois de janvier 2026 à trois mois d'ici
    op.execute(
        "SELECT market.extend_monthly_partitions((current_date + interval '3 months')::date)"
    )

    op.execute(COPY_INTO_PARTITIONED)
    # Toutes ses bougies sont désormais dans la table partitionnée : l'ancienne est retirée
    op.execute("DROP TABLE candles_before_partitioning")
    op.execute("ANALYZE candles")


def downgrade() -> None:
    op.execute("ALTER TABLE candles RENAME TO candles_partitioned")
    op.execute(
        "ALTER TABLE candles_partitioned RENAME CONSTRAINT candles_pkey TO candles_partitioned_pkey"
    )
    op.execute(_candles_table("candles", partitioned=False))
    op.execute(COPY_BACK_TO_PLAIN)
    op.execute("DROP TABLE candles_partitioned")
    op.execute("DROP FUNCTION market.extend_monthly_partitions(date)")
    op.execute("DROP FUNCTION market.create_monthly_partitions(regclass, date, date)")

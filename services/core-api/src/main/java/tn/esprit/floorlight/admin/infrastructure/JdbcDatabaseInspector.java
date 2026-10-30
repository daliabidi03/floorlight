package tn.esprit.floorlight.admin.infrastructure;

import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.admin.domain.DatabaseHealth;
import tn.esprit.floorlight.admin.domain.DatabaseHealth.PartitionRows;
import tn.esprit.floorlight.admin.domain.DatabaseHealth.SlowQuery;
import tn.esprit.floorlight.admin.domain.DatabaseInspector;

/**
 * La base de core-api pour la supervision (ADM-12, ADR-018) : taille, requêtes les plus coûteuses
 * (pg_stat_statements, schéma {@code extensions}), lignes tombées dans une partition par défaut.
 */
@Component
class JdbcDatabaseInspector implements DatabaseInspector {

    /** Assez pour reconnaître une requête dans le code, pas plus. */
    static final int QUERY_TEXT_LENGTH = 160;

    private static final Logger LOGGER = LoggerFactory.getLogger(JdbcDatabaseInspector.class);

    private final JdbcClient jdbc;

    JdbcDatabaseInspector(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public DatabaseHealth inspect(int slowQueryCount) {
        long size = jdbc.sql("SELECT pg_database_size(current_database())")
                .query(Long.class)
                .single();
        // Les partitions par défaut de core-api (V32) : elles doivent rester vides
        List<PartitionRows> defaults = jdbc.sql("SELECT 'core.executions_default' AS partition, count(*) AS rows"
                        + " FROM core.executions_default UNION ALL"
                        + " SELECT 'core.audit_logs_default', count(*) FROM core.audit_logs_default")
                .query((row, number) -> new PartitionRows(row.getString("partition"), row.getLong("rows")))
                .list();
        Optional<List<SlowQuery>> slowQueries = slowQueries(slowQueryCount);
        return new DatabaseHealth(size, slowQueries.isPresent(), slowQueries.orElse(List.of()), defaults);
    }

    /** Vide si le suivi des requêtes n'est pas disponible (extension absente, ou non chargée). */
    private Optional<List<SlowQuery>> slowQueries(int count) {
        boolean isInstalled = jdbc.sql("SELECT to_regclass('extensions.pg_stat_statements') IS NOT NULL")
                .query(Boolean.class)
                .single();
        if (!isInstalled) {
            return Optional.empty();
        }
        try {
            return Optional.of(jdbc.sql("SELECT role.rolname AS role, statement.calls, statement.mean_exec_time,"
                            + " statement.max_exec_time, statement.total_exec_time,"
                            + " left(regexp_replace(statement.query, '\\s+', ' ', 'g'), :length) AS query"
                            + " FROM extensions.pg_stat_statements statement"
                            + " JOIN pg_roles role ON role.oid = statement.userid"
                            + " ORDER BY statement.total_exec_time DESC LIMIT :count")
                    .param("length", QUERY_TEXT_LENGTH)
                    .param("count", count)
                    .query((row, number) -> new SlowQuery(
                            row.getString("role"),
                            row.getLong("calls"),
                            row.getDouble("mean_exec_time"),
                            row.getDouble("max_exec_time"),
                            row.getDouble("total_exec_time"),
                            row.getString("query")))
                    .list());
        } catch (DataAccessException unavailable) {
            // Extension installée mais bibliothèque non chargée (shared_preload_libraries), ou droit absent
            LOGGER.atWarn()
                    .addKeyValue("error", unavailable.getClass().getSimpleName())
                    .log("Suivi des requêtes illisible : pg_stat_statements indisponible");
            return Optional.empty();
        }
    }
}

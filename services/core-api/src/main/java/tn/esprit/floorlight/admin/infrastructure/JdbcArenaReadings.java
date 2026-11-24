package tn.esprit.floorlight.admin.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import tn.esprit.floorlight.admin.domain.ArenaReadings;
import tn.esprit.floorlight.admin.domain.ClientPopulation;

/**
 * Statistiques de l'Arène en SQL (ADR-019 D3, ADR-026 D8) : concours, inscriptions et défis
 * réussis, lus à la demande (quelques concours, une ligne par défi réussi : pas de vue des jours
 * clos). Comptes clients seulement, comme les autres statistiques ; même instantané pour tout.
 */
@Component
class JdbcArenaReadings implements ArenaReadings {

    /** Comptes clients de la population choisie (tous, vrais, démonstration, parcours), alias {@code account}. */
    private static final String CLIENTS = "account.account_type = 'CLIENT'"
            + " AND (CAST(:isDemo AS boolean) IS NULL OR account.is_demo = CAST(:isDemo AS boolean))"
            + " AND (CAST(:isTest AS boolean) IS NULL OR account.is_test_account = CAST(:isTest AS boolean))";

    /**
     * Chaque concours qui finit pendant la période ou après, avec ses inscrits de la population :
     * ceux qui ont fait exécuter au moins un ordre dans le portefeuille du concours, et les scores
     * finals (nuls tant que le classement n'est pas figé ; ignorés par les agrégats).
     */
    private static final String COMPETITIONS = "SELECT competition.id, competition.title,"
            + " competition.starts_at, competition.ends_at, competition.archived_at,"
            + " count(entry.user_id) AS participants,"
            + " count(entry.user_id) FILTER (WHERE EXISTS (SELECT 1 FROM core.orders traded"
            + " WHERE traded.portfolio_id = entry.portfolio_id AND traded.filled_quantity > 0)) AS trading_participants,"
            + " max(entry.final_score) AS best_score,"
            + " percentile_cont(0.5) WITHIN GROUP (ORDER BY entry.final_score) AS median_score"
            + " FROM core.competitions competition"
            + " LEFT JOIN (core.competition_entries entry JOIN core.users account"
            + " ON account.id = entry.user_id AND " + CLIENTS + ")"
            + " ON entry.competition_id = competition.id"
            + " WHERE competition.ends_at >= :from"
            + " GROUP BY competition.id"
            + " ORDER BY competition.starts_at DESC, competition.title";

    private static final String ENTRIES = "SELECT count(*) FROM core.competition_entries entry"
            + " JOIN core.users account ON account.id = entry.user_id"
            + " WHERE entry.joined_at >= :from AND entry.joined_at < :now AND " + CLIENTS;

    /** Réussites constatées par défi : depuis toujours, et datées de la période. */
    private static final String COMPLETIONS = "SELECT completion.challenge_code, count(*) AS accounts,"
            + " count(*) FILTER (WHERE completion.achieved_at >= :from AND completion.achieved_at < :now) AS in_period"
            + " FROM core.challenge_completions completion"
            + " JOIN core.users account ON account.id = completion.user_id"
            + " WHERE " + CLIENTS
            + " GROUP BY completion.challenge_code";

    private final JdbcClient jdbc;
    private final TransactionTemplate snapshot;

    JdbcArenaReadings(JdbcClient jdbc, PlatformTransactionManager transactionManager) {
        this.jdbc = jdbc;
        this.snapshot = new TransactionTemplate(transactionManager);
        this.snapshot.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);
        this.snapshot.setReadOnly(true);
    }

    @Override
    public Snapshot read(Instant from, Instant now, ClientPopulation population) {
        Map<String, Object> parameters = new HashMap<>();
        parameters.put("from", utc(from));
        parameters.put("now", utc(now));
        parameters.put("isDemo", population.demoFilter());
        parameters.put("isTest", population.testFilter());
        return snapshot.execute(status -> new Snapshot(
                jdbc.sql(COMPETITIONS)
                        .params(parameters)
                        .query((row, number) -> competition(row))
                        .list(),
                jdbc.sql(ENTRIES).params(parameters).query(Long.class).single(),
                jdbc
                        .sql(COMPLETIONS)
                        .params(parameters)
                        .query((row, number) -> Map.entry(
                                row.getString("challenge_code"),
                                new CompletionCount(row.getLong("accounts"), row.getLong("in_period"))))
                        .list()
                        .stream()
                        .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue))));
    }

    private static CompetitionRow competition(ResultSet row) throws SQLException {
        return new CompetitionRow(
                row.getObject("id", UUID.class),
                row.getString("title"),
                instant(row, "starts_at"),
                instant(row, "ends_at"),
                instant(row, "archived_at"),
                row.getLong("participants"),
                row.getLong("trading_participants"),
                row.getObject("best_score", Double.class),
                row.getObject("median_score", Double.class));
    }

    private static Instant instant(ResultSet row, String column) throws SQLException {
        OffsetDateTime value = row.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }

    /** Horodatages échangés en UTC explicite : aucune dépendance au fuseau de la machine (CLAUDE.md §3). */
    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}

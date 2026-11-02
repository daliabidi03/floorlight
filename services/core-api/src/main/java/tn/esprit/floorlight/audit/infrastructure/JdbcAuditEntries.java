package tn.esprit.floorlight.audit.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Consumer;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.audit.domain.AuditEntries;
import tn.esprit.floorlight.audit.domain.AuditEntry;
import tn.esprit.floorlight.audit.domain.AuditPage;
import tn.esprit.floorlight.audit.domain.AuditSearchCriteria;
import tn.esprit.floorlight.audit.domain.AuditSearchCriteria.TextSearch;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * Journal d'audit en SQL (JDBC) : ajout seul, lecture dans l'ordre de la chaîne, recherche filtrée.
 * Toutes les valeurs sont passées en paramètres, jamais concaténées dans la requête.
 */
@Repository
class JdbcAuditEntries implements AuditEntries {

    /** Clé du verrou consultatif PostgreSQL qui sérialise les ajouts (valeur arbitraire, fixe). */
    static final long APPEND_LOCK_KEY = 4_250_007_001L;

    private static final TypeReference<Map<String, String>> DETAILS_TYPE = new TypeReference<>() {};
    private static final String COLUMNS = "id, occurred_at, actor_id, actor_roles, action, target_type, target_id,"
            + " details::text AS details, correlation_id, previous_hash, hash";
    private static final int CHAIN_FETCH_SIZE = 500;

    private final JdbcClient jdbc;
    private final JsonMapper jsonMapper;

    JdbcAuditEntries(JdbcClient jdbc, JsonMapper jsonMapper) {
        this.jdbc = jdbc;
        this.jsonMapper = jsonMapper;
    }

    @Override
    public void lockForAppend() {
        jdbc.sql("SELECT pg_advisory_xact_lock(:key)")
                .param("key", APPEND_LOCK_KEY)
                .query()
                .singleRow();
    }

    @Override
    public Optional<String> lastHash() {
        return jdbc.sql("SELECT hash FROM core.audit_logs ORDER BY id DESC LIMIT 1")
                .query(String.class)
                .optional();
    }

    @Override
    public long insert(AuditEntry entry) {
        return jdbc.sql("""
                        INSERT INTO core.audit_logs (occurred_at, actor_id, actor_roles, action, target_type, target_id,
                                                details, correlation_id, previous_hash, hash)
                        VALUES (:occurredAt, :actorId, :actorRoles, :action, :targetType, :targetId,
                                CAST(:details AS jsonb), :correlationId, :previousHash, :hash)
                        RETURNING id""")
                .param("occurredAt", utc(entry.occurredAt()))
                .param("actorId", entry.actorId())
                .param("actorRoles", entry.actorRoles())
                .param("action", entry.action())
                .param("targetType", entry.targetType())
                .param("targetId", entry.targetId())
                .param("details", jsonMapper.writeValueAsString(entry.details()))
                .param("correlationId", entry.correlationId())
                .param("previousHash", entry.previousHash())
                .param("hash", entry.hash())
                .query(Long.class)
                .single();
    }

    @Override
    public void forEachInChainOrder(Consumer<AuditEntry> visitor) {
        jdbc.sql("SELECT " + COLUMNS + " FROM core.audit_logs ORDER BY id")
                .withFetchSize(CHAIN_FETCH_SIZE)
                .query((RowCallbackHandler) row -> visitor.accept(toEntry(row)));
    }

    /** Les lignes qui répondent au texte cherché, de l'une des façons de {@link TextSearch}. */
    private static String textCondition(TextSearch text, Map<String, Object> parameters) {
        List<String> alternatives = new ArrayList<>();
        alternatives.add("details::text ILIKE :textPattern ESCAPE '\\'");
        alternatives.add("target_id ILIKE :textPattern ESCAPE '\\'");
        alternatives.add("correlation_id = :textExact");
        parameters.put("textPattern", "%" + escapeLikeWildcards(text.text()) + "%");
        parameters.put("textExact", text.text());
        if (!text.actions().isEmpty()) {
            alternatives.add("action IN (:textActions)");
            parameters.put("textActions", text.actions());
        }
        if (!text.actorIds().isEmpty()) {
            alternatives.add("actor_id IN (:textActors)");
            parameters.put("textActors", text.actorIds());
        }
        return "(" + String.join(" OR ", alternatives) + ")";
    }

    /** « % » et « _ » saisis sont cherchés tels quels, pas comme jokers. */
    private static String escapeLikeWildcards(String text) {
        return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    @Override
    public AuditPage search(AuditSearchCriteria criteria, boolean isOldestFirst, int page, int size) {
        List<String> conditions = new ArrayList<>();
        Map<String, Object> parameters = new HashMap<>();
        if (!criteria.actions().isEmpty()) {
            conditions.add("action IN (:actions)");
            parameters.put("actions", criteria.actions());
        }
        if (criteria.actorId() != null) {
            conditions.add("actor_id = :actorId");
            parameters.put("actorId", criteria.actorId());
        }
        if (criteria.targetType() != null) {
            conditions.add("target_type = :targetType");
            parameters.put("targetType", criteria.targetType());
        }
        if (criteria.targetId() != null) {
            conditions.add("target_id = :targetId");
            parameters.put("targetId", criteria.targetId());
        }
        if (criteria.from() != null) {
            conditions.add("occurred_at >= :from");
            parameters.put("from", utc(criteria.from()));
        }
        if (criteria.to() != null) {
            conditions.add("occurred_at < :to");
            parameters.put("to", utc(criteria.to()));
        }
        if (criteria.text() != null) {
            conditions.add(textCondition(criteria.text(), parameters));
        }
        String where = conditions.isEmpty() ? "" : " WHERE " + String.join(" AND ", conditions);
        long total = jdbc.sql("SELECT count(*) FROM core.audit_logs" + where)
                .params(parameters)
                .query(Long.class)
                .single();
        parameters.put("limit", size);
        parameters.put("offset", (long) page * size);
        List<AuditEntry> entries = jdbc.sql("SELECT " + COLUMNS + " FROM core.audit_logs" + where
                        + (isOldestFirst ? " ORDER BY id" : " ORDER BY id DESC")
                        + " LIMIT :limit OFFSET :offset")
                .params(parameters)
                .query((row, rowNumber) -> toEntry(row))
                .list();
        return new AuditPage(entries, total);
    }

    @Override
    public List<AuditEntry> findByActor(UUID actorId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.audit_logs WHERE actor_id = :actorId ORDER BY id")
                .param("actorId", actorId)
                .query((row, rowNumber) -> toEntry(row))
                .list();
    }

    /** Horodatages échangés en UTC explicite : aucune dépendance au fuseau de la machine (CLAUDE.md §3). */
    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }

    private AuditEntry toEntry(ResultSet row) throws SQLException {
        String actorId = row.getString("actor_id");
        return new AuditEntry(
                row.getLong("id"),
                row.getObject("occurred_at", OffsetDateTime.class).toInstant(),
                actorId == null ? null : UUID.fromString(actorId),
                row.getString("actor_roles"),
                row.getString("action"),
                row.getString("target_type"),
                row.getString("target_id"),
                jsonMapper.readValue(row.getString("details"), DETAILS_TYPE),
                row.getString("correlation_id"),
                row.getString("previous_hash"),
                row.getString("hash"));
    }
}

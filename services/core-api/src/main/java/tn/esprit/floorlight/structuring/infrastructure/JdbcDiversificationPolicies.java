package tn.esprit.floorlight.structuring.infrastructure;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.structuring.domain.DiversificationPolicies;
import tn.esprit.floorlight.structuring.domain.DiversificationPolicy;
import tn.esprit.floorlight.structuring.domain.DiversificationPolicy.Rule;
import tn.esprit.floorlight.structuring.domain.DiversificationPolicy.Status;

/** Les politiques de diversification et leurs règles, en SQL. */
@Repository
class JdbcDiversificationPolicies implements DiversificationPolicies {

    private static final int MAX_LISTED = 50;
    private static final String COLUMNS =
            "SELECT id, author_id, name, description, status, review_note, created_at FROM core.diversification_policies";

    private final JdbcClient jdbc;

    JdbcDiversificationPolicies(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void insert(DiversificationPolicy policy) {
        jdbc.sql("INSERT INTO core.diversification_policies (id, author_id, name, description, status, created_at)"
                        + " VALUES (:id, :author, :name, :description, :status, :createdAt)")
                .param("id", policy.id())
                .param("author", policy.authorId())
                .param("name", policy.name())
                .param("description", policy.description())
                .param("status", policy.status().name())
                .param("createdAt", JdbcModelPortfolios.utc(policy.createdAt()))
                .update();
        for (Rule rule : policy.rules()) {
            jdbc.sql("INSERT INTO core.diversification_policy_rules (policy_id, kind, target, threshold, severity)"
                            + " VALUES (:id, :kind, :target, :threshold, :severity)")
                    .param("id", policy.id())
                    .param("kind", rule.kind())
                    .param("target", rule.target().orElse(null))
                    .param("threshold", rule.threshold())
                    .param("severity", rule.severity())
                    .update();
        }
    }

    @Override
    public void review(DiversificationPolicy policy, UUID reviewerId, Instant at) {
        jdbc.sql("UPDATE core.diversification_policies SET status = :status, review_note = :note,"
                        + " reviewed_by = :reviewer, reviewed_at = :at WHERE id = :id")
                .param("id", policy.id())
                .param("status", policy.status().name())
                .param("note", policy.reviewNote().orElse(null))
                .param("reviewer", reviewerId)
                .param("at", JdbcModelPortfolios.utc(at))
                .update();
    }

    @Override
    public Optional<DiversificationPolicy> find(UUID id) {
        return jdbc.sql(COLUMNS + " WHERE id = :id")
                .param("id", id)
                .query((row, rowNumber) -> header(row))
                .optional()
                .map(this::withRules);
    }

    @Override
    public List<DiversificationPolicy> all() {
        return jdbc
                .sql(COLUMNS + " ORDER BY created_at DESC LIMIT :limit")
                .param("limit", MAX_LISTED)
                .query((row, rowNumber) -> header(row))
                .list()
                .stream()
                .map(this::withRules)
                .toList();
    }

    private DiversificationPolicy withRules(DiversificationPolicy header) {
        List<Rule> rules = jdbc.sql("SELECT kind, target, threshold, severity FROM core.diversification_policy_rules"
                        + " WHERE policy_id = :id ORDER BY kind, target NULLS FIRST, severity DESC")
                .param("id", header.id())
                .query((row, rowNumber) -> new Rule(
                        row.getString("kind"),
                        Optional.ofNullable(row.getString("target")),
                        row.getBigDecimal("threshold"),
                        row.getString("severity")))
                .list();
        return new DiversificationPolicy(
                header.id(),
                header.authorId(),
                header.name(),
                header.description(),
                header.status(),
                rules,
                header.reviewNote(),
                header.createdAt());
    }

    private static DiversificationPolicy header(java.sql.ResultSet row) throws java.sql.SQLException {
        return new DiversificationPolicy(
                row.getObject("id", UUID.class),
                row.getObject("author_id", UUID.class),
                row.getString("name"),
                row.getString("description"),
                Status.valueOf(row.getString("status")),
                List.of(),
                Optional.ofNullable(row.getString("review_note")),
                row.getTimestamp("created_at").toInstant());
    }
}

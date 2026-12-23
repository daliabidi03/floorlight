package tn.esprit.floorlight.challenges.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.challenges.domain.Competition;
import tn.esprit.floorlight.challenges.domain.CompetitionDraft;
import tn.esprit.floorlight.challenges.domain.Competitions;

/** Concours en SQL (JDBC). */
@Repository
class JdbcCompetitions implements Competitions {

    private static final String COLUMNS = "id, title, description, rules, starts_at, ends_at, initial_capital,"
            + " reference_currency, created_by, created_at, updated_at, archived_at, finalized_at,"
            + " join_code";

    private final JdbcClient jdbc;

    JdbcCompetitions(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void add(Competition competition) {
        CompetitionDraft draft = competition.draft();
        jdbc.sql("INSERT INTO core.competitions (" + COLUMNS + ") VALUES (:id, :title, :description, :rules,"
                        + " :startsAt, :endsAt, :initialCapital, :currency, :createdBy, :createdAt, :updatedAt,"
                        + " :archivedAt, :finalizedAt, :joinCode)")
                .param("id", competition.id())
                .param("title", draft.title())
                .param("description", draft.description())
                .param("rules", draft.rules())
                .param("startsAt", utc(draft.startsAt()))
                .param("endsAt", utc(draft.endsAt()))
                .param("initialCapital", draft.initialCapital())
                .param("currency", draft.referenceCurrency())
                .param("createdBy", competition.createdBy())
                .param("createdAt", utc(competition.createdAt()))
                .param("updatedAt", utc(competition.updatedAt()))
                .param("archivedAt", utc(competition.archivedAt()))
                .param("finalizedAt", utc(competition.finalizedAt()))
                .param("joinCode", competition.joinCode())
                .update();
    }

    @Override
    public void update(Competition competition) {
        CompetitionDraft draft = competition.draft();
        jdbc.sql("UPDATE core.competitions SET title = :title, description = :description, rules = :rules,"
                        + " starts_at = :startsAt, ends_at = :endsAt, initial_capital = :initialCapital,"
                        + " reference_currency = :currency, updated_at = :updatedAt, archived_at = :archivedAt"
                        + " WHERE id = :id")
                .param("id", competition.id())
                .param("title", draft.title())
                .param("description", draft.description())
                .param("rules", draft.rules())
                .param("startsAt", utc(draft.startsAt()))
                .param("endsAt", utc(draft.endsAt()))
                .param("initialCapital", draft.initialCapital())
                .param("currency", draft.referenceCurrency())
                .param("updatedAt", utc(competition.updatedAt()))
                .param("archivedAt", utc(competition.archivedAt()))
                .update();
    }

    @Override
    public Optional<Competition> findById(UUID id) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.competitions WHERE id = :id")
                .param("id", id)
                .query(JdbcCompetitions::competition)
                .optional();
    }

    @Override
    public Optional<Competition> findByJoinCode(String joinCode) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.competitions WHERE join_code = :joinCode")
                .param("joinCode", joinCode)
                .query(JdbcCompetitions::competition)
                .optional();
    }

    @Override
    public int countOpenPrivateBy(UUID authorId, Instant now) {
        return jdbc.sql("SELECT count(*) FROM core.competitions WHERE created_by = :authorId"
                        + " AND join_code IS NOT NULL AND archived_at IS NULL AND ends_at > :now")
                .param("authorId", authorId)
                .param("now", utc(now))
                .query(Integer.class)
                .single();
    }

    @Override
    public List<Competition> findAll(boolean includeArchived) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.competitions WHERE :includeArchived OR archived_at IS NULL"
                        + " ORDER BY starts_at DESC, id")
                .param("includeArchived", includeArchived)
                .query(JdbcCompetitions::competition)
                .list();
    }

    @Override
    public List<Competition> findRunning(Instant now) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.competitions WHERE archived_at IS NULL"
                        + " AND starts_at <= :now AND ends_at > :now")
                .param("now", utc(now))
                .query(JdbcCompetitions::competition)
                .list();
    }

    @Override
    public List<Competition> findEndedNotFinalized(Instant now) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.competitions WHERE finalized_at IS NULL AND ends_at <= :now")
                .param("now", utc(now))
                .query(JdbcCompetitions::competition)
                .list();
    }

    @Override
    public void markFinalized(UUID id, Instant at) {
        jdbc.sql("UPDATE core.competitions SET finalized_at = :at WHERE id = :id")
                .param("id", id)
                .param("at", utc(at))
                .update();
    }

    private static Competition competition(ResultSet row, int rowNumber) throws SQLException {
        return new Competition(
                row.getObject("id", UUID.class),
                new CompetitionDraft(
                        row.getString("title"),
                        row.getString("description"),
                        row.getString("rules"),
                        instant(row, "starts_at"),
                        instant(row, "ends_at"),
                        row.getBigDecimal("initial_capital").stripTrailingZeros(),
                        row.getString("reference_currency")),
                row.getObject("created_by", UUID.class),
                instant(row, "created_at"),
                instant(row, "updated_at"),
                instant(row, "archived_at"),
                instant(row, "finalized_at"),
                row.getString("join_code"));
    }

    private static Instant instant(ResultSet row, String column) throws SQLException {
        Timestamp value = row.getTimestamp(column);
        return value == null ? null : value.toInstant();
    }

    private static Object utc(Instant moment) {
        return moment == null ? null : moment.atOffset(ZoneOffset.UTC);
    }
}

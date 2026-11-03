package tn.esprit.floorlight.challenges.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.challenges.domain.CompetitionEntries;
import tn.esprit.floorlight.challenges.domain.CompetitionEntry;
import tn.esprit.floorlight.challenges.domain.Standing;

/** Inscriptions aux concours en SQL (JDBC). */
@Repository
class JdbcCompetitionEntries implements CompetitionEntries {

    private static final String COLUMNS =
            "competition_id, user_id, portfolio_id, joined_at, final_rank, final_return, final_drawdown, final_score,"
                    + " final_value";

    private final JdbcClient jdbc;

    JdbcCompetitionEntries(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void add(CompetitionEntry entry) {
        jdbc.sql("INSERT INTO core.competition_entries (competition_id, user_id, portfolio_id, joined_at)"
                        + " VALUES (:competitionId, :userId, :portfolioId, :joinedAt)")
                .param("competitionId", entry.competitionId())
                .param("userId", entry.userId())
                .param("portfolioId", entry.portfolioId())
                .param("joinedAt", entry.joinedAt().atOffset(ZoneOffset.UTC))
                .update();
    }

    @Override
    public Optional<CompetitionEntry> find(UUID competitionId, UUID userId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.competition_entries"
                        + " WHERE competition_id = :competitionId AND user_id = :userId")
                .param("competitionId", competitionId)
                .param("userId", userId)
                .query(JdbcCompetitionEntries::entry)
                .optional();
    }

    @Override
    public List<CompetitionEntry> findByCompetition(UUID competitionId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.competition_entries WHERE competition_id = :competitionId"
                        + " ORDER BY joined_at, user_id")
                .param("competitionId", competitionId)
                .query(JdbcCompetitionEntries::entry)
                .list();
    }

    @Override
    public List<CompetitionEntry> findByUser(UUID userId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.competition_entries WHERE user_id = :userId"
                        + " ORDER BY joined_at DESC")
                .param("userId", userId)
                .query(JdbcCompetitionEntries::entry)
                .list();
    }

    @Override
    public Map<UUID, Integer> countByCompetition() {
        return jdbc
                .sql("SELECT competition_id, count(*) AS entries FROM core.competition_entries GROUP BY 1")
                .query((row, rowNumber) ->
                        Map.entry(row.getObject("competition_id", UUID.class), row.getInt("entries")))
                .list()
                .stream()
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }

    @Override
    public void saveFinal(UUID competitionId, UUID userId, CompetitionEntry.FinalStanding finalStanding) {
        Standing standing = finalStanding.standing();
        jdbc.sql("UPDATE core.competition_entries SET final_rank = :rank, final_return = :totalReturn,"
                        + " final_drawdown = :drawdown, final_score = :score, final_value = :finalValue"
                        + " WHERE competition_id = :competitionId AND user_id = :userId")
                .param("competitionId", competitionId)
                .param("userId", userId)
                .param("rank", finalStanding.rank())
                .param("totalReturn", standing.totalReturn())
                .param("drawdown", standing.maxDrawdown())
                .param("score", standing.score())
                .param("finalValue", finalStanding.finalValue())
                .update();
    }

    private static CompetitionEntry entry(ResultSet row, int rowNumber) throws SQLException {
        int rank = row.getInt("final_rank");
        CompetitionEntry.FinalStanding finalStanding = row.wasNull()
                ? null
                : new CompetitionEntry.FinalStanding(
                        rank,
                        new Standing(
                                row.getDouble("final_return"),
                                row.getDouble("final_drawdown"),
                                row.getDouble("final_score")),
                        row.getBigDecimal("final_value").stripTrailingZeros());
        return new CompetitionEntry(
                row.getObject("competition_id", UUID.class),
                row.getObject("user_id", UUID.class),
                row.getObject("portfolio_id", UUID.class),
                row.getTimestamp("joined_at").toInstant(),
                finalStanding);
    }
}

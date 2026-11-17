package tn.esprit.floorlight.challenges.infrastructure;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.challenges.domain.CompetitionSnapshots;

/** Relevés des portefeuilles de concours en SQL (JDBC). */
@Repository
class JdbcCompetitionSnapshots implements CompetitionSnapshots {

    private final JdbcClient jdbc;

    JdbcCompetitionSnapshots(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void add(UUID portfolioId, Instant takenAt, BigDecimal totalValue) {
        jdbc.sql("INSERT INTO core.competition_snapshots (portfolio_id, taken_at, total_value)"
                        + " VALUES (:portfolioId, :takenAt, :totalValue) ON CONFLICT DO NOTHING")
                .param("portfolioId", portfolioId)
                .param("takenAt", takenAt.atOffset(ZoneOffset.UTC))
                .param("totalValue", totalValue)
                .update();
    }

    @Override
    public Map<UUID, List<BigDecimal>> valuesOf(Collection<UUID> portfolioIds, Instant until) {
        Map<UUID, List<BigDecimal>> values = new HashMap<>();
        if (portfolioIds.isEmpty()) {
            return values;
        }
        jdbc.sql(
                        "SELECT portfolio_id, total_value FROM core.competition_snapshots"
                                + " WHERE portfolio_id IN (:portfolioIds) AND taken_at <= :until ORDER BY portfolio_id, taken_at")
                .param("portfolioIds", portfolioIds)
                .param("until", until.atOffset(ZoneOffset.UTC))
                .query((row, rowNumber) ->
                        Map.entry(row.getObject("portfolio_id", UUID.class), row.getBigDecimal("total_value")))
                .list()
                .forEach(entry -> values.computeIfAbsent(entry.getKey(), id -> new ArrayList<>())
                        .add(entry.getValue()));
        return values;
    }

    @Override
    public Map<UUID, List<BigDecimal>> dailyValuesOf(Collection<UUID> portfolioIds, Instant until) {
        Map<UUID, List<BigDecimal>> values = new HashMap<>();
        if (portfolioIds.isEmpty()) {
            return values;
        }
        jdbc.sql("SELECT portfolio_id, total_value FROM ("
                        + " SELECT DISTINCT ON (portfolio_id, (taken_at AT TIME ZONE 'UTC')::date)"
                        + " portfolio_id, taken_at, total_value FROM core.competition_snapshots"
                        + " WHERE portfolio_id IN (:portfolioIds) AND taken_at <= :until"
                        + " ORDER BY portfolio_id, (taken_at AT TIME ZONE 'UTC')::date, taken_at DESC) AS daily"
                        + " ORDER BY portfolio_id, taken_at")
                .param("portfolioIds", portfolioIds)
                .param("until", until.atOffset(ZoneOffset.UTC))
                .query((row, rowNumber) -> values.computeIfAbsent(
                                row.getObject("portfolio_id", UUID.class), id -> new ArrayList<>())
                        .add(row.getBigDecimal("total_value")))
                .list();
        return values;
    }
}

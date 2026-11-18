package tn.esprit.floorlight.portfolio.infrastructure;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.portfolio.TradeSettlements;

/**
 * Les règlements des exécutions, lus dans le journal du portefeuille (EXT-147). La position après
 * chaque exécution est la somme des achats moins les ventes de l'instrument, depuis la dernière
 * remise à zéro du portefeuille : le journal suffit, aucune autre table n'est lue.
 */
@Repository
class JdbcTradeSettlements implements TradeSettlements {

    private static final String SQL = """
            WITH journal AS (
                SELECT t.*,
                       count(*) FILTER (WHERE t.kind = 'RESET')
                           OVER (PARTITION BY t.portfolio_id ORDER BY t.sequence) AS epoch
                FROM core.portfolio_transactions t
                JOIN core.portfolios p ON p.id = t.portfolio_id
                WHERE p.owner_id = :ownerId
            ),
            running AS (
                SELECT journal.*,
                       sum(CASE kind WHEN 'BUY' THEN quantity WHEN 'SELL' THEN -quantity ELSE 0 END)
                           OVER (PARTITION BY portfolio_id, symbol, epoch ORDER BY sequence) AS position_after
                FROM journal
            )
            SELECT r.execution_id,
                   p.name,
                   p.reference_currency,
                   max(r.amount) FILTER (WHERE r.kind IN ('BUY', 'SELL')) AS cash_movement,
                   coalesce(-sum(r.amount) FILTER (WHERE r.kind = 'FEE'), 0) AS fee,
                   max(r.exchange_rate) AS exchange_rate,
                   max(r.exchange_rate_source) AS exchange_rate_source,
                   (array_agg(r.cash_after ORDER BY r.sequence DESC))[1] AS cash_after,
                   max(r.realized_pnl) AS realized_pnl,
                   max(r.position_after) FILTER (WHERE r.kind IN ('BUY', 'SELL')) AS position_after
            FROM running r
            JOIN core.portfolios p ON p.id = r.portfolio_id
            WHERE r.execution_id IN (:executionIds)
            GROUP BY r.execution_id, p.name, p.reference_currency
            """;

    private final JdbcClient jdbc;

    JdbcTradeSettlements(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Map<UUID, Settlement> of(UUID ownerId, Collection<UUID> executionIds) {
        Map<UUID, Settlement> settlements = new HashMap<>();
        if (executionIds.isEmpty()) {
            return settlements;
        }
        jdbc.sql(SQL)
                .param("ownerId", ownerId)
                .param("executionIds", executionIds)
                .query((row, rowNumber) -> {
                    settlements.put(row.getObject("execution_id", UUID.class), toSettlement(row));
                    return row.getObject("execution_id", UUID.class);
                })
                .list();
        return settlements;
    }

    private static Settlement toSettlement(ResultSet row) throws SQLException {
        return new Settlement(
                row.getString("name"),
                row.getString("reference_currency"),
                row.getBigDecimal("cash_movement"),
                row.getBigDecimal("fee"),
                Optional.ofNullable(row.getBigDecimal("exchange_rate")),
                Optional.ofNullable(row.getString("exchange_rate_source")),
                row.getBigDecimal("cash_after"),
                Optional.ofNullable(row.getBigDecimal("realized_pnl")),
                Optional.ofNullable(row.getBigDecimal("position_after")).orElse(BigDecimal.ZERO));
    }
}

package tn.esprit.floorlight.trading.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.trading.domain.ExecutionHistory;
import tn.esprit.floorlight.trading.domain.HistorySortField;
import tn.esprit.floorlight.trading.domain.OrderSide;
import tn.esprit.floorlight.trading.domain.OrderSource;
import tn.esprit.floorlight.trading.domain.OrderType;

/**
 * Historique des transactions en SQL : les filtres sont toujours des paramètres ; la colonne de tri
 * vient d'une liste fermée, jamais de la requête du client.
 */
@Repository
class JdbcExecutionHistory implements ExecutionHistory {

    private static final Map<HistorySortField, String> SORT_COLUMNS = Map.of(
            HistorySortField.EXECUTED_AT, "e.executed_at",
            HistorySortField.SYMBOL, "e.symbol",
            HistorySortField.QUANTITY, "e.quantity",
            HistorySortField.PRICE, "e.price",
            HistorySortField.NOTIONAL, "e.notional");

    private static final String FROM = " FROM core.executions e JOIN core.orders o ON o.id = e.order_id";

    private final JdbcClient jdbc;

    JdbcExecutionHistory(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public HistoryPage search(HistoryCriteria criteria, HistorySort sort, int page, int size) {
        List<String> conditions = new ArrayList<>(List.of("o.owner_id = :ownerId"));
        Map<String, Object> parameters = new HashMap<>(Map.of("ownerId", criteria.ownerId()));
        criteria.portfolioId().ifPresent(portfolioId -> {
            conditions.add("e.portfolio_id = :portfolioId");
            parameters.put("portfolioId", portfolioId);
        });
        criteria.from().ifPresent(from -> {
            conditions.add("e.executed_at >= :from");
            parameters.put("from", utc(from));
        });
        criteria.to().ifPresent(to -> {
            conditions.add("e.executed_at < :to");
            parameters.put("to", utc(to));
        });
        criteria.symbol().ifPresent(symbol -> {
            conditions.add("e.symbol = :symbol");
            parameters.put("symbol", symbol);
        });
        criteria.side().ifPresent(side -> {
            conditions.add("e.side = :side");
            parameters.put("side", side.name());
        });
        criteria.orderType().ifPresent(orderType -> {
            conditions.add("o.order_type = :orderType");
            parameters.put("orderType", orderType.name());
        });
        String where = " WHERE " + String.join(" AND ", conditions);
        long total = jdbc.sql("SELECT count(*)" + FROM + where)
                .params(parameters)
                .query(Long.class)
                .single();
        String direction = sort.isAscending() ? " ASC" : " DESC";
        parameters.put("limit", size);
        parameters.put("offset", (long) page * size);
        List<HistoryLine> lines = jdbc.sql("SELECT e.id, e.order_id, e.portfolio_id, e.executed_at, e.symbol, e.side,"
                        + " o.order_type, o.source, e.quantity, e.price, e.currency, e.notional, e.commission"
                        + FROM + where
                        + " ORDER BY " + SORT_COLUMNS.get(sort.field()) + direction + ", e.executed_at DESC, e.id"
                        + " LIMIT :limit OFFSET :offset")
                .params(parameters)
                .query((row, rowNumber) -> toLine(row))
                .list();
        return new HistoryPage(lines, total);
    }

    private static HistoryLine toLine(ResultSet row) throws SQLException {
        return new HistoryLine(
                row.getObject("id", UUID.class),
                row.getObject("order_id", UUID.class),
                row.getObject("portfolio_id", UUID.class),
                row.getObject("executed_at", OffsetDateTime.class).toInstant(),
                row.getString("symbol"),
                OrderSide.valueOf(row.getString("side")),
                OrderType.valueOf(row.getString("order_type")),
                OrderSource.valueOf(row.getString("source")),
                row.getBigDecimal("quantity"),
                row.getBigDecimal("price"),
                row.getString("currency"),
                row.getBigDecimal("notional"),
                row.getBigDecimal("commission"));
    }

    /** Horodatages en UTC, comme ils sont enregistrés (CLAUDE.md §3). */
    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}

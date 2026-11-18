package tn.esprit.floorlight.trading.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.trading.domain.ExecutionHistory;
import tn.esprit.floorlight.trading.domain.OrderSide;
import tn.esprit.floorlight.trading.domain.OrderSource;
import tn.esprit.floorlight.trading.domain.OrderType;

/**
 * Historique des transactions en SQL : les filtres sont toujours des paramètres ; la colonne de tri
 * vient d'une liste fermée, jamais de la requête du client.
 */
@Repository
class JdbcExecutionHistory implements ExecutionHistory {

    private final JdbcClient jdbc;

    JdbcExecutionHistory(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public HistoryPage search(HistoryCriteria criteria, HistorySort sort, int page, int size) {
        HistoryFilter filter = HistoryFilter.of(criteria);
        String where = filter.where();
        Map<String, Object> parameters = new HashMap<>(filter.parameters());
        long total = jdbc.sql("SELECT count(*)" + HistoryFilter.FROM + where)
                .params(parameters)
                .query(Long.class)
                .single();
        String direction = sort.isAscending() ? " ASC" : " DESC";
        parameters.put("limit", size);
        parameters.put("offset", (long) page * size);
        List<HistoryLine> lines = jdbc.sql("SELECT e.id, e.order_id, e.portfolio_id, e.executed_at, e.symbol, e.side,"
                        + " o.order_type, o.source, e.quantity, e.price, e.currency, e.notional, e.commission"
                        + HistoryFilter.FROM + where
                        + " ORDER BY " + HistoryFilter.SORT_COLUMNS.get(sort.field()) + direction
                        + ", e.executed_at DESC, e.id"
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
}

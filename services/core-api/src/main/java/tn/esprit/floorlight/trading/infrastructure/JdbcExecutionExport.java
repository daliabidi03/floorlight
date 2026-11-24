package tn.esprit.floorlight.trading.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.portfolio.RetiredPortfolios;
import tn.esprit.floorlight.trading.domain.ExecutionExport;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistoryCriteria;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistorySort;
import tn.esprit.floorlight.trading.domain.OrderSide;
import tn.esprit.floorlight.trading.domain.OrderSource;
import tn.esprit.floorlight.trading.domain.OrderType;
import tn.esprit.floorlight.trading.domain.TimeInForce;

/** L'historique détaillé en SQL (EXT-147), mêmes filtres et même tri que la page. */
@Repository
class JdbcExecutionExport implements ExecutionExport {

    private final JdbcClient jdbc;
    private final RetiredPortfolios retiredPortfolios;

    JdbcExecutionExport(JdbcClient jdbc, RetiredPortfolios retiredPortfolios) {
        this.jdbc = jdbc;
        this.retiredPortfolios = retiredPortfolios;
    }

    @Override
    public List<ExportLine> lines(HistoryCriteria criteria, HistorySort sort, int limit) {
        HistoryFilter filter = HistoryFilter.of(criteria, retiredPortfolios.idsOf(criteria.ownerId()));
        Map<String, Object> parameters = new HashMap<>(filter.parameters());
        parameters.put("limit", limit);
        String direction = sort.isAscending() ? " ASC" : " DESC";
        return jdbc.sql("SELECT e.id, e.order_id, e.portfolio_id, e.executed_at, e.symbol, e.side, o.order_type,"
                        + " o.time_in_force, o.source, e.quantity, o.limit_price, o.stop_price, e.price,"
                        + " e.reference_price, e.price_source, e.currency, e.notional, e.commission, e.spread_cost,"
                        + " e.impact_cost, o.risk_light, o.note"
                        + HistoryFilter.FROM + filter.where()
                        + " ORDER BY " + HistoryFilter.SORT_COLUMNS.get(sort.field()) + direction
                        + ", e.executed_at DESC, e.id LIMIT :limit")
                .params(parameters)
                .query((row, rowNumber) -> toLine(row))
                .list();
    }

    @Override
    public long count(HistoryCriteria criteria) {
        HistoryFilter filter = HistoryFilter.of(criteria, retiredPortfolios.idsOf(criteria.ownerId()));
        return jdbc.sql("SELECT count(*)" + HistoryFilter.FROM + filter.where())
                .params(filter.parameters())
                .query(Long.class)
                .single();
    }

    private static ExportLine toLine(ResultSet row) throws SQLException {
        return new ExportLine(
                row.getObject("id", UUID.class),
                row.getObject("order_id", UUID.class),
                row.getObject("portfolio_id", UUID.class),
                row.getObject("executed_at", OffsetDateTime.class).toInstant(),
                row.getString("symbol"),
                OrderSide.valueOf(row.getString("side")),
                OrderType.valueOf(row.getString("order_type")),
                TimeInForce.valueOf(row.getString("time_in_force")),
                OrderSource.valueOf(row.getString("source")),
                row.getBigDecimal("quantity"),
                Optional.ofNullable(row.getBigDecimal("limit_price")),
                Optional.ofNullable(row.getBigDecimal("stop_price")),
                row.getBigDecimal("price"),
                row.getBigDecimal("reference_price"),
                Optional.ofNullable(row.getString("price_source")),
                row.getString("currency"),
                row.getBigDecimal("notional"),
                row.getBigDecimal("commission"),
                row.getBigDecimal("spread_cost"),
                row.getBigDecimal("impact_cost"),
                Optional.ofNullable(row.getString("risk_light")),
                Optional.ofNullable(row.getString("note")));
    }
}

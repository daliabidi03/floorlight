package tn.esprit.floorlight.notifications.infrastructure;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.notifications.domain.PriceAlert;
import tn.esprit.floorlight.notifications.domain.PriceAlertDirection;
import tn.esprit.floorlight.notifications.domain.PriceAlerts;

/** Les alertes de prix, en SQL. */
@Repository
class JdbcPriceAlerts implements PriceAlerts {

    private static final String COLUMNS =
            "id, user_id, symbol, direction, threshold, created_at, triggered_at, trigger_price";
    /** Les dernières déclenchées restent visibles un moment, sous celles qui attendent. */
    private static final int TRIGGERED_SHOWN = 20;

    private final JdbcClient jdbc;

    JdbcPriceAlerts(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void insert(PriceAlert alert) {
        jdbc.sql("INSERT INTO core.price_alerts (" + COLUMNS + ")"
                        + " VALUES (:id, :userId, :symbol, :direction, :threshold, :createdAt, NULL, NULL)")
                .param("id", alert.id())
                .param("userId", alert.userId())
                .param("symbol", alert.symbol())
                .param("direction", alert.direction().name())
                .param("threshold", alert.threshold())
                .param("createdAt", JdbcNotifications.utc(alert.createdAt()))
                .update();
    }

    @Override
    public List<PriceAlert> of(UUID userId) {
        return jdbc.sql("(SELECT " + COLUMNS
                        + " FROM core.price_alerts WHERE user_id = :userId AND triggered_at IS NULL)"
                        + " UNION ALL (SELECT " + COLUMNS + " FROM core.price_alerts"
                        + " WHERE user_id = :userId AND triggered_at IS NOT NULL ORDER BY triggered_at DESC LIMIT :shown)"
                        + " ORDER BY triggered_at DESC NULLS FIRST, created_at DESC")
                .param("userId", userId)
                .param("shown", TRIGGERED_SHOWN)
                .query(JdbcPriceAlerts::alertOf)
                .list();
    }

    @Override
    public List<PriceAlert> allActive() {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.price_alerts WHERE triggered_at IS NULL")
                .query(JdbcPriceAlerts::alertOf)
                .list();
    }

    @Override
    public long countActive(UUID userId) {
        return jdbc.sql("SELECT count(*) FROM core.price_alerts WHERE user_id = :userId AND triggered_at IS NULL")
                .param("userId", userId)
                .query(Long.class)
                .single();
    }

    @Override
    public boolean markTriggered(UUID alertId, BigDecimal price, Instant now) {
        return jdbc.sql("UPDATE core.price_alerts SET triggered_at = :now, trigger_price = :price"
                                + " WHERE id = :id AND triggered_at IS NULL")
                        .param("now", JdbcNotifications.utc(now))
                        .param("price", price)
                        .param("id", alertId)
                        .update()
                == 1;
    }

    @Override
    public boolean delete(UUID userId, UUID alertId) {
        return jdbc.sql("DELETE FROM core.price_alerts WHERE id = :id AND user_id = :userId")
                        .param("id", alertId)
                        .param("userId", userId)
                        .update()
                == 1;
    }

    @Override
    public void deleteAllOf(UUID userId) {
        jdbc.sql("DELETE FROM core.price_alerts WHERE user_id = :userId")
                .param("userId", userId)
                .update();
    }

    private static PriceAlert alertOf(ResultSet row, int rowNumber) throws SQLException {
        Timestamp triggeredAt = row.getTimestamp("triggered_at");
        return new PriceAlert(
                row.getObject("id", UUID.class),
                row.getObject("user_id", UUID.class),
                row.getString("symbol"),
                PriceAlertDirection.valueOf(row.getString("direction")),
                row.getBigDecimal("threshold").stripTrailingZeros(),
                row.getTimestamp("created_at").toInstant(),
                triggeredAt == null ? null : triggeredAt.toInstant(),
                row.getBigDecimal("trigger_price"));
    }
}

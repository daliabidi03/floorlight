package tn.esprit.floorlight.admin.infrastructure;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import tn.esprit.floorlight.admin.domain.ActiveClients;
import tn.esprit.floorlight.admin.domain.AlertCount;
import tn.esprit.floorlight.admin.domain.ClientPopulation;
import tn.esprit.floorlight.admin.domain.DayVolume;
import tn.esprit.floorlight.admin.domain.InstrumentActivity;
import tn.esprit.floorlight.admin.domain.OrderDay;
import tn.esprit.floorlight.admin.domain.StatisticsReadings;

/**
 * Statistiques par jour en SQL (ADR-019) : chaque lecture réunit une vue matérialisée (les jours
 * clos, avant {@code closed_until}) et la fonction qui la définit, appelée sur la suite. Toutes les
 * lectures d'un appel se font sur un même instantané (lecture répétable) : un rafraîchissement
 * pendant l'appel ne compte rien deux fois.
 */
@Component
class JdbcStatisticsReadings implements StatisticsReadings {

    /** Vues des jours clos, rafraîchies ensemble (V34). */
    static final List<String> CLOSED_DAY_VIEWS = List.of(
            "core.daily_client_activity",
            "core.daily_order_activity",
            "core.daily_trading_volume",
            "core.daily_risk_alerts",
            "core.daily_audited_actions");

    private static final int ACTIVE_WINDOW_SHORT_DAYS = 7;
    private static final int ACTIVE_WINDOW_LONG_DAYS = 30;
    /** Filtre commun : tous les clients, les vrais, ceux de démonstration ou ceux des parcours (AUD-28). */
    private static final String POPULATION = "(CAST(:isDemo AS boolean) IS NULL OR is_demo = CAST(:isDemo AS boolean))"
            + " AND (CAST(:isTest AS boolean) IS NULL OR is_test_account = CAST(:isTest AS boolean))";
    /** Jours clos de la période, puis la suite à partir de la limite (ou du début de la période). */
    private static final String SINCE_LIMIT =
            "greatest((SELECT closed_until FROM core.statistics_refreshes WHERE id = 1), :from)";

    private final JdbcClient jdbc;
    private final TransactionTemplate snapshot;
    private final TransactionTemplate refresh;

    JdbcStatisticsReadings(JdbcClient jdbc, PlatformTransactionManager transactionManager) {
        this.jdbc = jdbc;
        this.snapshot = new TransactionTemplate(transactionManager);
        this.snapshot.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);
        this.snapshot.setReadOnly(true);
        this.refresh = new TransactionTemplate(transactionManager);
    }

    @Override
    public Snapshot read(Instant from, Instant now, ClientPopulation population, int topInstrumentCount) {
        Map<String, Object> parameters = new HashMap<>();
        parameters.put("from", utc(from));
        parameters.put("fromDay", LocalDate.ofInstant(from, ZoneOffset.UTC));
        parameters.put("now", utc(now));
        parameters.put("isDemo", population.demoFilter());
        parameters.put("isTest", population.testFilter());
        parameters.put("limit", topInstrumentCount);
        return snapshot.execute(status -> new Snapshot(
                activeClientsByDay(parameters),
                ordersByDay(parameters),
                volumes(parameters),
                topInstruments(parameters),
                riskAlerts(parameters),
                auditedActions(parameters),
                activeClients(now, population),
                closedUntil()));
    }

    @Override
    public Instant closedUntil() {
        return jdbc.sql("SELECT closed_until FROM core.statistics_refreshes WHERE id = 1")
                .query(OffsetDateTime.class)
                .single()
                .toInstant();
    }

    @Override
    public void refreshClosedDays() {
        refresh.executeWithoutResult(status -> {
            CLOSED_DAY_VIEWS.forEach(view ->
                    jdbc.sql("REFRESH MATERIALIZED VIEW CONCURRENTLY " + view).update());
            // now() est l'heure du début de la transaction : la même que celle des vues rafraîchies
            jdbc.sql("UPDATE core.statistics_refreshes SET closed_until = date_trunc('day', now(), 'UTC'),"
                            + " refreshed_at = now() WHERE id = 1")
                    .update();
        });
    }

    /** Les lignes d'une vue des jours clos, puis celles de sa fonction après la limite. */
    private static String closedThenOpen(String view, String function, String columns) {
        return "SELECT " + columns + " FROM " + view + " WHERE day >= :fromDay AND " + POPULATION
                + " UNION ALL SELECT " + columns + " FROM " + function + "(" + SINCE_LIMIT + ", :now) WHERE "
                + POPULATION;
    }

    private Map<LocalDate, Long> activeClientsByDay(Map<String, Object> parameters) {
        String rows =
                closedThenOpen("core.daily_client_activity", "core.client_activity_by_day", "day, active_clients");
        return jdbc
                .sql("SELECT day, sum(active_clients) AS clients FROM (" + rows + ") rows GROUP BY day")
                .params(parameters)
                .query((row, number) -> Map.entry(row.getObject("day", LocalDate.class), row.getLong("clients")))
                .list()
                .stream()
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }

    private Map<LocalDate, OrderDay> ordersByDay(Map<String, Object> parameters) {
        String rows = closedThenOpen(
                "core.daily_order_activity",
                "core.order_activity_by_day",
                "day, placed, filled, partially_filled, pending, cancelled, rejected, expired");
        return jdbc
                .sql("SELECT day, sum(placed) AS placed, sum(filled) AS filled,"
                        + " sum(partially_filled) AS partially_filled, sum(pending) AS pending,"
                        + " sum(cancelled) AS cancelled, sum(rejected) AS rejected, sum(expired) AS expired"
                        + " FROM (" + rows + ") rows GROUP BY day")
                .params(parameters)
                .query((row, number) -> new OrderDay(
                        row.getObject("day", LocalDate.class),
                        row.getLong("placed"),
                        row.getLong("filled"),
                        row.getLong("partially_filled"),
                        row.getLong("pending"),
                        row.getLong("cancelled"),
                        row.getLong("rejected"),
                        row.getLong("expired")))
                .list()
                .stream()
                .collect(Collectors.toMap(OrderDay::day, day -> day));
    }

    private List<DayVolume> volumes(Map<String, Object> parameters) {
        String rows = closedThenOpen(
                "core.daily_trading_volume", "core.trading_volume_by_day", "day, currency, executions, notional");
        return jdbc.sql("SELECT day, currency, sum(executions) AS executions, sum(notional) AS notional" + " FROM ("
                        + rows + ") rows GROUP BY day, currency ORDER BY day, currency")
                .params(parameters)
                .query((row, number) -> new DayVolume(
                        row.getObject("day", LocalDate.class),
                        row.getString("currency"),
                        row.getLong("executions"),
                        notional(row)))
                .list();
    }

    private List<InstrumentActivity> topInstruments(Map<String, Object> parameters) {
        String rows = closedThenOpen(
                "core.daily_trading_volume", "core.trading_volume_by_day", "symbol, currency, executions, notional");
        return jdbc.sql("SELECT symbol, currency, sum(executions) AS executions, sum(notional) AS notional"
                        + " FROM (" + rows + ") rows GROUP BY symbol, currency"
                        + " ORDER BY sum(executions) DESC, symbol LIMIT :limit")
                .params(parameters)
                .query((row, number) -> new InstrumentActivity(
                        row.getString("symbol"), row.getString("currency"), row.getLong("executions"), notional(row)))
                .list();
    }

    private List<AlertCount> riskAlerts(Map<String, Object> parameters) {
        String rows = closedThenOpen("core.daily_risk_alerts", "core.risk_alerts_by_day", "kind, opened");
        return jdbc.sql("SELECT kind, sum(opened) AS opened FROM (" + rows + ") rows GROUP BY kind"
                        + " ORDER BY sum(opened) DESC, kind")
                .params(parameters)
                .query((row, number) -> new AlertCount(row.getString("kind"), row.getLong("opened")))
                .list();
    }

    private Map<String, Long> auditedActions(Map<String, Object> parameters) {
        String rows = closedThenOpen("core.daily_audited_actions", "core.audited_actions_by_day", "action, actions");
        return jdbc
                .sql("SELECT action, sum(actions) AS actions FROM (" + rows + ") rows GROUP BY action")
                .params(parameters)
                .query((row, number) -> Map.entry(row.getString("action"), row.getLong("actions")))
                .list()
                .stream()
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }

    /** Clients distincts sur chaque fenêtre : compté sur le journal lui-même, pas additionné par jour. */
    private ActiveClients activeClients(Instant now, ClientPopulation population) {
        LocalDate today = LocalDate.ofInstant(now, ZoneOffset.UTC);
        Map<String, Object> parameters = new HashMap<>();
        parameters.put("today", utc(startOf(today)));
        parameters.put("shortWindow", utc(startOf(today.minusDays(ACTIVE_WINDOW_SHORT_DAYS - 1))));
        parameters.put("longWindow", utc(startOf(today.minusDays(ACTIVE_WINDOW_LONG_DAYS - 1))));
        parameters.put("now", utc(now));
        parameters.put("isDemo", population.demoFilter());
        parameters.put("isTest", population.testFilter());
        // La dernière activité de chaque client, la même que celle du suivi des apprenants
        // (core.client_last_activity, EXT-242) : une action faite par lui-même au journal ou une
        // activité de formation
        return jdbc.sql(
                        "SELECT count(*) FILTER (WHERE activity.last_activity_at >= :today) AS today,"
                                + " count(*) FILTER (WHERE activity.last_activity_at >= :shortWindow) AS short_window,"
                                + " count(*) AS long_window"
                                + " FROM core.client_last_activity(:longWindow, :now) activity"
                                + " JOIN core.users account ON account.id = activity.user_id"
                                + " AND account.account_type = 'CLIENT'"
                                + " WHERE (CAST(:isDemo AS boolean) IS NULL OR account.is_demo = CAST(:isDemo AS boolean))"
                                + " AND (CAST(:isTest AS boolean) IS NULL OR account.is_test_account = CAST(:isTest AS boolean))")
                .params(parameters)
                .query((row, number) -> new ActiveClients(
                        row.getLong("today"), row.getLong("short_window"), row.getLong("long_window")))
                .single();
    }

    private static Instant startOf(LocalDate day) {
        return day.atStartOfDay(ZoneOffset.UTC).toInstant();
    }

    private static BigDecimal notional(ResultSet row) throws SQLException {
        return row.getBigDecimal("notional");
    }

    /** Horodatages échangés en UTC explicite : aucune dépendance au fuseau de la machine (CLAUDE.md §3). */
    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}

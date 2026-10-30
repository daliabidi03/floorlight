package tn.esprit.floorlight.shared.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.ManualTaskExecutor;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tn.esprit.floorlight.support.TestClock;
import tools.jackson.databind.json.JsonMapper;

/**
 * Partitions mensuelles des exécutions et du journal d'audit (ADR-018 D2) sur un vrai PostgreSQL.
 * Les essais qui créent des partitions ou une table le font dans une transaction annulée : la base
 * partagée par les tests reste telle quelle.
 */
@IntegrationTest
class MonthlyPartitionsIntegrationTest {

    private static final DateTimeFormatter MONTH_SUFFIX = DateTimeFormatter.ofPattern("yyyy_MM");

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Autowired
    private MonthlyPartitions partitions;

    @Autowired
    private TestClock clock;

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private QuoteCache quotes;

    @Autowired
    private ScriptedExecutionModel model;

    @Autowired
    @Qualifier("riskReviewExecutor")
    private ManualTaskExecutor riskThread;

    private LocalDate today() {
        return LocalDate.ofInstant(clock.instant(), ZoneOffset.UTC);
    }

    private List<String> partitionsOf(String table) {
        return jdbcTemplate.queryForList(
                "SELECT child.relname FROM pg_inherits"
                        + " JOIN pg_class child ON child.oid = pg_inherits.inhrelid"
                        + " WHERE pg_inherits.inhparent = CAST(? AS regclass) ORDER BY child.relname",
                String.class,
                table);
    }

    /** Le corps s'exécute dans une transaction annulée à la fin, quoi qu'il arrive. */
    private void inRolledBackTransaction(Consumer<JdbcTemplate> body) {
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            status.setRollbackOnly();
            body.accept(jdbcTemplate);
        });
    }

    @Test
    void executionsAndAuditLogsHaveAPartitionPerMonthUpToThreeMonthsAhead() {
        for (String table : List.of("core.executions", "core.audit_logs")) {
            String name = table.substring("core.".length());
            assertThat(jdbcTemplate.queryForObject(
                            "SELECT relkind::text FROM pg_class WHERE oid = CAST(? AS regclass)", String.class, table))
                    .isEqualTo("p");
            assertThat(partitionsOf(table))
                    .contains(
                            name + "_before_2026",
                            name + "_2026_01",
                            name + "_" + today().format(MONTH_SUFFIX),
                            name + "_"
                                    + today().plusMonths(MonthlyPartitions.MONTHS_AHEAD)
                                            .format(MONTH_SUFFIX),
                            name + "_default");
        }
    }

    @Test
    void anExecutionAndItsAuditEntryLandInThePartitionOfTheirMonth() {
        ApiClient api = new ApiClient(mockMvc, jsonMapper, mailer);
        String trader = api.login(api.registerVerifiedClient("partitions", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        model.reset();
        MarketQuotes.publish(quotes, "AAPL", "100");
        String portfolioId = api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Partitions", "referenceCurrency", "USD", "initialCapital", "10000"),
                        trader))
                .get("id")
                .asString();
        assertThat(api.post(
                        "/api/v1/orders",
                        Map.of(
                                "portfolioId", portfolioId,
                                "symbol", "AAPL",
                                "side", "BUY",
                                "orderType", "MARKET",
                                "quantity", "1",
                                "timeInForce", "GTC"),
                        trader,
                        "Idempotency-Key",
                        UUID.randomUUID().toString()))
                .hasStatus(201);
        riskThread.discardPending();

        String month = today().format(MONTH_SUFFIX);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT tableoid::regclass::text FROM core.executions WHERE portfolio_id = CAST(? AS uuid)",
                        String.class,
                        portfolioId))
                .isEqualTo("core.executions_" + month);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT tableoid::regclass::text FROM core.audit_logs ORDER BY id DESC LIMIT 1", String.class))
                .isEqualTo("core.audit_logs_" + month);

        // Le même identifiant d'exécution, dans un autre mois, est refusé comme dans une table unique
        inRolledBackTransaction(jdbc -> assertThatThrownBy(() -> jdbc.update("""
                        INSERT INTO core.executions (id, order_id, portfolio_id, symbol, side, quantity, price,
                            currency, notional, commission, spread_cost, impact_cost, reference_price,
                            model_version, parameters_version, executed_at)
                        SELECT id, order_id, portfolio_id, symbol, side, quantity, price, currency, notional,
                            commission, spread_cost, impact_cost, reference_price, model_version,
                            parameters_version, TIMESTAMPTZ '2026-01-15 10:00:00+00'
                        FROM core.executions WHERE portfolio_id = CAST(? AS uuid)""", portfolioId))
                .isInstanceOf(DuplicateKeyException.class)
                .hasMessageContaining("existe déjà"));
    }

    @Test
    void aHashAlreadyInTheJournalIsRefusedInAnyMonth() {
        // Une inscription est auditée : le mois en cours a au moins une entrée
        ApiClient api = new ApiClient(mockMvc, jsonMapper, mailer);
        api.registerVerifiedClient("hash", "Trader");
        String month = today().format(MONTH_SUFFIX);
        inRolledBackTransaction(jdbc -> {
            assertThatThrownBy(() -> jdbc.update("""
                            INSERT INTO core.audit_logs (occurred_at, actor_roles, action, details, previous_hash, hash)
                            SELECT TIMESTAMPTZ '2026-01-15 10:00:00+00', actor_roles, action, details, previous_hash, hash
                            FROM core.audit_logs WHERE tableoid = CAST(? AS regclass) ORDER BY id LIMIT 1""", "core.audit_logs_" + month))
                    .isInstanceOf(DuplicateKeyException.class)
                    .hasMessageContaining("contient déjà le hash");
        });
    }

    @Test
    void eachMonthlyPartitionStaysAppendOnly() {
        String month = today().format(MONTH_SUFFIX);
        for (String partition : List.of("core.executions_" + month, "core.audit_logs_" + month)) {
            assertThatThrownBy(() -> jdbcTemplate.execute("DELETE FROM " + partition))
                    .isInstanceOf(DataAccessException.class)
                    .rootCause()
                    .hasMessageContaining("ajout seul");
            assertThatThrownBy(() -> jdbcTemplate.execute("TRUNCATE " + partition))
                    .isInstanceOf(DataAccessException.class)
                    .rootCause()
                    .hasMessageContaining("ajout seul");
        }
    }

    @Test
    void creatingTheUpcomingMonthsAgainCreatesNothingNew() {
        partitions.createUpcomingMonths();
        List<String> before = partitionsOf("core.audit_logs");

        partitions.createUpcomingMonths();

        assertThat(partitionsOf("core.audit_logs")).isEqualTo(before);
        inRolledBackTransaction(jdbc -> {
            LocalDate sixMonthsAhead = today().plusMonths(6);
            Integer created =
                    jdbc.queryForObject("SELECT core.extend_monthly_partitions(?)", Integer.class, sixMonthsAhead);
            // Trois mois de plus, pour chacune des deux tables
            assertThat(created).isEqualTo(6);
            assertThat(jdbc.queryForObject("SELECT core.extend_monthly_partitions(?)", Integer.class, sixMonthsAhead))
                    .isZero();
        });
    }

    @Test
    void aMonthAlreadyInTheDefaultPartitionStaysThereInsteadOfFailing() {
        inRolledBackTransaction(jdbc -> {
            jdbc.execute("CREATE TABLE core.partition_probe (at TIMESTAMPTZ NOT NULL) PARTITION BY RANGE (at)");
            jdbc.execute("CREATE TABLE core.partition_probe_default PARTITION OF core.partition_probe DEFAULT");
            jdbc.update("INSERT INTO core.partition_probe VALUES (TIMESTAMPTZ '2030-05-10 12:00:00+00')");

            Integer created = jdbc.queryForObject(
                    "SELECT core.create_monthly_partitions('core.partition_probe', DATE '2030-04-01',"
                            + " DATE '2030-06-01', false)",
                    Integer.class);

            // Avril et juin sont créés ; mai reste dans la partition par défaut, avec sa ligne
            assertThat(created).isEqualTo(2);
            assertThat(partitionsOf("core.partition_probe"))
                    .containsExactly("partition_probe_2030_04", "partition_probe_2030_06", "partition_probe_default");
            assertThat(jdbc.queryForObject("SELECT tableoid::regclass::text FROM core.partition_probe", String.class))
                    .isEqualTo("core.partition_probe_default");
        });
    }
}

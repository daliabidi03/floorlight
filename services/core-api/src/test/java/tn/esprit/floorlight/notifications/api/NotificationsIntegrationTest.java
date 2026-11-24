package tn.esprit.floorlight.notifications.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.transaction.support.TransactionTemplate;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.challenges.CompetitionFinished;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.jobs.JobFinished;
import tn.esprit.floorlight.market.domain.Quote;
import tn.esprit.floorlight.market.domain.QuoteReceived;
import tn.esprit.floorlight.market.domain.QuoteSource;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.RecordingNotificationMailer;
import tn.esprit.floorlight.trading.OrderNotice;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Les notifications de bout en bout dans core-api (EXT-53 à EXT-55, ADR-052) : chaque source devient une
 * notification après la validation de son fait, selon les préférences ; annonces et alertes de prix.
 */
@IntegrationTest
class NotificationsIntegrationTest {

    private static final Duration DELIVERY = Duration.ofSeconds(10);
    private static final int MANY_RECIPIENTS = 120;
    private static final AtomicLong QUOTE_SEQUENCE = new AtomicLong(System.currentTimeMillis());

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer identityMailer;

    @Autowired
    private RecordingNotificationMailer notificationMailer;

    @Autowired
    private DemoAccountsService demoAccounts;

    @Autowired
    private ApplicationEventPublisher events;

    @Autowired
    private TransactionTemplate transaction;

    @Autowired
    private JdbcTemplate jdbc;

    private ApiClient api;
    private String email;
    private String token;
    private UUID userId;

    @BeforeEach
    void signInANewClient() {
        api = new ApiClient(mockMvc, jsonMapper, identityMailer);
        email = api.registerVerifiedClient("cloche", "Joueur de la cloche");
        token = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();
        userId =
                UUID.fromString(api.body(api.get("/api/v1/me", token)).get("id").asString());
    }

    /** Un fait publié dans une transaction, comme le ferait son module. */
    private void publish(Object event) {
        transaction.executeWithoutResult(status -> events.publishEvent(event));
    }

    private JsonNode notifications(String query) {
        return api.body(api.get("/api/v1/me/notifications" + query, token));
    }

    private JsonNode awaitNotifications(int count) {
        await().atMost(DELIVERY).until(() -> notifications("").get("total").asInt() >= count);
        return notifications("");
    }

    private OrderNotice executed(String symbol) {
        return new OrderNotice(
                userId,
                UUID.randomUUID(),
                symbol,
                OrderNotice.Kind.EXECUTED,
                true,
                new BigDecimal("5"),
                new BigDecimal("187.25"),
                "USD",
                null,
                Instant.now());
    }

    private void setPreferences(Map<String, String> channels) {
        List<Map<String, String>> changes = channels.entrySet().stream()
                .map(entry -> Map.of("type", entry.getKey(), "channel", entry.getValue()))
                .toList();
        assertThat(api.put("/api/v1/me/notification-preferences", Map.of("preferences", changes), token))
                .hasStatusOk();
    }

    private int auditRows(String action) {
        return jdbc.queryForObject(
                "SELECT count(*) FROM core.audit_logs WHERE action = ? AND actor_id = ?",
                Integer.class,
                action,
                userId);
    }

    @Test
    void anExecutedOrderBecomesAnUnreadNotificationThatCanBeMarkedRead() {
        publish(executed("AAPL"));

        JsonNode page = awaitNotifications(1);
        JsonNode first = page.get("items").get(0);
        assertThat(first.get("type").asString()).isEqualTo("ORDER_EXECUTED");
        assertThat(first.get("title").asString()).isEqualTo("Ordre exécuté : achat de 5 AAPL");
        assertThat(first.get("body").asString()).contains("au prix moyen de 187,25 USD");
        assertThat(first.get("readAt").isNull()).isTrue();
        assertThat(api.body(api.get("/api/v1/me/notifications/unread-count", token))
                        .get("unreadCount")
                        .asInt())
                .isEqualTo(1);

        assertThat(api.post("/api/v1/me/notifications/" + first.get("id").asString() + "/read", Map.of(), token))
                .hasStatus(204);
        assertThat(notifications("?unreadOnly=true").get("total").asInt()).isZero();
        // La notification d'un autre compte n'existe pas pour celui-ci
        assertThat(api.post("/api/v1/me/notifications/" + UUID.randomUUID() + "/read", Map.of(), token))
                .hasStatus(404);
    }

    @Test
    void theChoiceOfEachTypeIsAppliedByTheServerAndAudited() {
        setPreferences(Map.of("ORDER_EXECUTED", "EMAIL", "JOB_FINISHED", "OFF"));
        assertThat(auditRows("NOTIFICATION_PREFERENCES_CHANGED")).isEqualTo(1);

        publish(new JobFinished(userId, UUID.randomUUID(), "backtest", true, "Backtest terminé."));
        publish(executed("MSFT"));

        JsonNode page = awaitNotifications(1);
        await().atMost(DELIVERY).until(() -> !notificationMailer.sentTo(email).isEmpty());
        assertThat(page.get("total").asInt()).isEqualTo(1);
        assertThat(page.get("items").get(0).get("type").asString()).isEqualTo("ORDER_EXECUTED");
        assertThat(notificationMailer.sentTo(email).getFirst().notification().title())
                .isEqualTo("Ordre exécuté : achat de 5 MSFT");

        JsonNode preferences = api.body(api.get("/api/v1/me/notification-preferences", token));
        assertThat(preferences.size()).isEqualTo(10); // ORDER_SUSPENDED ajouté (ADR-107 D2)
        assertThat(preferences.toString()).contains("\"type\":\"JOB_FINISHED\"", "\"channel\":\"OFF\"");
    }

    @Test
    void securityAlertsCannotBeMovedToEmailOnlyBecauseTheEmailAlwaysLeaves() {
        assertThat(api.put(
                        "/api/v1/me/notification-preferences",
                        Map.of("preferences", List.of(Map.of("type", "SECURITY", "channel", "EMAIL"))),
                        token))
                .hasStatus(400)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("SECURITY_EMAIL_ALWAYS_SENT");
    }

    @Test
    void aLoginFromANewDeviceBecomesASecurityNotification() {
        // Le premier appareil du compte est celui de la connexion du début du test
        var login = mockMvc.post()
                .uri("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .header(HttpHeaders.USER_AGENT, "Mozilla/5.0 (Windows NT 10.0) Gecko/20100101 Firefox/145.0")
                .content(api.json(Map.of("email", email, "password", ApiClient.STRONG_PASSWORD)))
                .exchange();
        assertThat(login).hasStatusOk();

        JsonNode first = awaitNotifications(1).get("items").get(0);
        assertThat(first.get("type").asString()).isEqualTo("SECURITY");
        assertThat(first.get("body").asString()).startsWith("Depuis Firefox sur Windows.");
    }

    @Test
    void longCalculationsCompetitionsAndPassedLevelsAreAnnounced() {
        publish(new JobFinished(userId, UUID.randomUUID(), "title_explanation", true, "Expliqué."));
        publish(new JobFinished(userId, UUID.randomUUID(), "stress_test", false, ""));
        UUID competition = UUID.randomUUID();
        publish(new CompetitionFinished(
                competition, "Défi d'automne", List.of(new CompetitionFinished.Result(userId, 2, 3))));
        String levelPassed = """
                {"eventId": "%s", "service": "market-engine", "occurredAt": "2026-11-09T10:00:00Z",
                 "actorId": "%s", "actorRoles": ["TRADER"], "action": "GAME_LEVEL_PASSED",
                 "targetType": "GAME_RUN", "targetId": "%s",
                 "details": {"level": "etude-de-marche", "position": "3", "title": "L'étude de marché",
                             "score": "155", "nextTitle": "La bulle de Nuvola"}}
                """.formatted(UUID.randomUUID(), userId, UUID.randomUUID());
        assertThat(mockMvc.post()
                        .uri("/internal/v1/audit-events")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("X-Internal-Token", TestKeys.INTERNAL_API_TOKEN)
                        .content(levelPassed)
                        .exchange())
                .hasStatus(202);

        JsonNode items = awaitNotifications(3).get("items");
        assertThat(notifications("").get("total").asInt()).isEqualTo(3);
        assertThat(items.toString())
                .contains("Stress test échoué", "Concours terminé : « Défi d'automne »", "Vous finissez 2e sur 3")
                .contains("Niveau 3 réussi : L'étude de marché", "Le niveau 4, « La bulle de Nuvola », est ouvert")
                .doesNotContain("Expliqué");
        assertThat(notifications("?type=COMPETITION_RESULT")
                        .get("items")
                        .get(0)
                        .get("link")
                        .asString())
                .isEqualTo("/arena/competitions/" + competition);
        assertThat(api.post("/api/v1/me/notifications/read-all", Map.of(), token))
                .hasStatusOk();
        assertThat(api.body(api.get("/api/v1/me/notifications/unread-count", token))
                        .get("unreadCount")
                        .asInt())
                .isZero();
    }

    @Test
    void anAdministratorAnnouncesToARoleAndEverySendingIsAudited() {
        demoAccounts.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        String admin = api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
        Map<String, String> announcement = Map.of(
                "audience", "TRADER", "title", "Maintenance samedi", "body", "La plateforme s'arrête 10 minutes.");

        assertThat(api.post("/api/v1/admin/announcements", announcement, token)).hasStatus(403);
        var sent = api.post("/api/v1/admin/announcements", announcement, admin);

        assertThat(sent).hasStatus(201);
        assertThat(api.body(sent).get("recipients").asInt()).isPositive();
        JsonNode received = awaitNotifications(1).get("items").get(0);
        assertThat(received.get("type").asString()).isEqualTo("ANNOUNCEMENT");
        assertThat(received.get("title").asString()).isEqualTo("Maintenance samedi");
        assertThat(api.body(api.get("/api/v1/admin/announcements", admin))
                        .get(0)
                        .get("title")
                        .asString())
                .isEqualTo("Maintenance samedi");
        assertThat(jdbc.queryForObject(
                        "SELECT count(*) FROM core.audit_logs WHERE action = 'ANNOUNCEMENT_SENT'"
                                + " AND details ->> 'title' = 'Maintenance samedi'",
                        Integer.class))
                .isPositive();
        assertThat(api.post(
                        "/api/v1/admin/announcements",
                        Map.of("audience", "VISITEURS", "title", "Titre", "body", "Texte"),
                        admin))
                .hasStatus(400);
    }

    /**
     * Une annonce à des centaines de comptes s'écrit d'un coup (préférences lues en une fois, insertion
     * groupée) : sur la plateforme réelle, 205 destinataires prenaient 12,6 s, une notification après
     * l'autre. Chaque choix reste respecté.
     */
    @Test
    void anAnnouncementToManyAccountsIsWrittenAtOnceAndFollowsEachChoice() {
        List<UUID> analysts = new java.util.ArrayList<>();
        for (int index = 0; index < MANY_RECIPIENTS; index++) {
            UUID id = UUID.randomUUID();
            analysts.add(id);
            jdbc.update(
                    "INSERT INTO core.users (id, display_name, account_type, status, created_at, updated_at)"
                            + " VALUES (?, ?, 'COLLABORATOR', 'ACTIVE', now(), now())",
                    id,
                    "Analyste " + index);
            jdbc.update(
                    "INSERT INTO core.user_roles (user_id, role_code, granted_at) VALUES (?, 'ANALYST', now())", id);
        }
        UUID silent = analysts.getFirst();
        jdbc.update(
                "INSERT INTO core.notification_preferences (user_id, type, channel, updated_at)"
                        + " VALUES (?, 'ANNOUNCEMENT', 'OFF', now())",
                silent);
        jdbc.update(
                "INSERT INTO core.user_roles (user_id, role_code, granted_at) VALUES (?, 'ANALYST', now())", userId);
        setPreferences(Map.of("ANNOUNCEMENT", "EMAIL"));
        demoAccounts.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        String admin = api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
        try {
            var sent = api.post(
                    "/api/v1/admin/announcements",
                    Map.of("audience", "ANALYST", "title", "Réunion des analystes", "body", "Lundi à 9 h."),
                    admin);

            assertThat(sent).hasStatus(201);
            assertThat(jdbc.queryForObject(
                            "SELECT count(*) FROM core.notifications WHERE title = 'Réunion des analystes'"
                                    + " AND user_id = ANY (?::uuid[])",
                            Integer.class,
                            (Object) analysts.stream().map(UUID::toString).toArray(String[]::new)))
                    .isEqualTo(MANY_RECIPIENTS - 1);
            assertThat(jdbc.queryForObject(
                            "SELECT count(*) FROM core.notifications WHERE user_id = ?", Integer.class, silent))
                    .isZero();
            await().atMost(DELIVERY)
                    .until(() -> notificationMailer.sentTo(email).stream()
                            .anyMatch(mail -> mail.notification().title().equals("Réunion des analystes")));
        } finally {
            for (UUID id : analysts) {
                jdbc.update("DELETE FROM core.notifications WHERE user_id = ?", id);
                jdbc.update("DELETE FROM core.notification_preferences WHERE user_id = ?", id);
                jdbc.update("DELETE FROM core.user_roles WHERE user_id = ?", id);
                jdbc.update("DELETE FROM core.users WHERE id = ?", id);
            }
        }
    }

    private void quote(String symbol, String price) {
        Instant now = Instant.now();
        BigDecimal value = new BigDecimal(price);
        events.publishEvent(new QuoteReceived(new Quote(
                symbol,
                value,
                value,
                value,
                value,
                value,
                0,
                QUOTE_SEQUENCE.incrementAndGet(),
                now,
                now,
                QuoteSource.SIMULATED)));
    }

    @Test
    void aPriceAlertTriggersOnceWhenThePriceCrossesItsThreshold() {
        quote("AAPL", "200");
        Map<String, Object> above = Map.of("symbol", "AAPL", "direction", "ABOVE", "threshold", "205");

        assertThat(api.post(
                        "/api/v1/me/price-alerts",
                        Map.of("symbol", "AAPL", "direction", "ABOVE", "threshold", "190"),
                        token))
                .hasStatus(422)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("PRICE_ALERT_ALREADY_REACHED");
        assertThat(api.post(
                        "/api/v1/me/price-alerts",
                        Map.of("symbol", "INCONNU", "direction", "ABOVE", "threshold", "1"),
                        token))
                .hasStatus(404);
        var created = api.post("/api/v1/me/price-alerts", above, token);
        assertThat(created).hasStatus(201);
        String alertId = api.body(created).get("id").asString();
        assertThat(auditRows("PRICE_ALERT_CREATED")).isEqualTo(1);

        quote("AAPL", "204.99");
        quote("AAPL", "206.10");
        quote("AAPL", "207");

        JsonNode notification = awaitNotifications(1).get("items").get(0);
        assertThat(notification.get("title").asString()).isEqualTo("Alerte de prix : AAPL au-dessus de 205,00 USD");
        assertThat(notification.get("body").asString()).startsWith("Le cours de AAPL est à 206,10 USD.");
        JsonNode alerts = api.body(api.get("/api/v1/me/price-alerts", token));
        assertThat(alerts.get(0).get("id").asString()).isEqualTo(alertId);
        assertThat(alerts.get(0).get("triggeredAt").isNull()).isFalse();
        // Une seule fois : les cotations suivantes ne redéclenchent rien
        assertThat(notifications("").get("total").asInt()).isEqualTo(1);

        var second = api.post(
                "/api/v1/me/price-alerts", Map.of("symbol", "AAPL", "direction", "BELOW", "threshold", "150"), token);
        assertThat(api.delete(
                        "/api/v1/me/price-alerts/" + api.body(second).get("id").asString(), token))
                .hasStatus(204);
        assertThat(api.delete("/api/v1/me/price-alerts/" + UUID.randomUUID(), token))
                .hasStatus(404);
        assertThat(auditRows("PRICE_ALERT_DELETED")).isEqualTo(1);
    }
}

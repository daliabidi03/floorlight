package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.identity.application.IdentityProperties;
import tn.esprit.floorlight.identity.application.IssuedPairPurge;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.ApiClient.Session;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.TestClock;
import tools.jackson.databind.json.JsonMapper;

/**
 * Fenêtre de grâce du rafraîchissement (ADR-005 §1, problème n° 6 de la Phase 3). Deux
 * rechargements de page rapprochés : le premier fait la rotation, mais sa réponse n'arrive jamais
 * au navigateur, qui présente donc de nouveau l'ancien cookie. Pendant la fenêtre, le serveur rend
 * la même paire ; après, c'est une réutilisation : la session est révoquée et l'incident journalisé.
 */
@IntegrationTest
class RefreshGracePeriodIntegrationTest {

    private static final int SIMULTANEOUS_REFRESHES = 4;

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private TestClock clock;

    @Autowired
    private IdentityProperties properties;

    @Autowired
    private IssuedPairPurge purge;

    private ApiClient api;

    @BeforeEach
    void createClient() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
    }

    @AfterEach
    void resetClock() {
        clock.reset();
    }

    private record Pair(int status, String accessToken, String refreshToken) {}

    private Pair refresh(String refreshToken) {
        MvcTestResult result = api.refresh(refreshToken);
        int status = result.getResponse().getStatus();
        if (status != 200) {
            return new Pair(status, null, null);
        }
        return new Pair(status, api.body(result).get("accessToken").asString(), ApiClient.refreshCookieOf(result));
    }

    private Session newSession(String prefix) {
        String email = api.registerVerifiedClient(prefix, "Rechargements");
        return api.login(email, ApiClient.STRONG_PASSWORD);
    }

    private String userIdOf(Session session) {
        return api.body(api.get("/api/v1/me", session.accessToken())).get("id").asString();
    }

    private int tokenCountOf(String userId) {
        return jdbcTemplate.queryForObject(
                "SELECT count(*) FROM core.refresh_tokens WHERE user_id = CAST(? AS uuid)", Integer.class, userId);
    }

    private int reuseAlertsOf(String userId) {
        return jdbcTemplate.queryForObject(
                "SELECT count(*) FROM core.audit_logs WHERE action = 'REFRESH_TOKEN_REUSED' AND actor_id = CAST(? AS uuid)",
                Integer.class,
                userId);
    }

    @Test
    void anOldTokenPresentedTwiceWithinTheWindowGivesBackTheSamePairWithoutANewSession() {
        Session session = newSession("grace");
        String userId = userIdOf(session);
        Pair rotated = refresh(session.refreshToken());
        assertThat(rotated.status()).isEqualTo(200);
        int tokensAfterRotation = tokenCountOf(userId);

        // Le navigateur n'a jamais reçu la réponse : il présente l'ancien cookie, deux fois, au milieu
        // de la fenêtre (l'horloge des tests suit aussi le temps réel : pas de marge d'une milliseconde)
        clock.advance(properties.refreshTokenGracePeriod().dividedBy(2));
        Pair firstReplay = refresh(session.refreshToken());
        Pair secondReplay = refresh(session.refreshToken());

        assertThat(firstReplay).isEqualTo(rotated);
        assertThat(secondReplay).isEqualTo(rotated);
        assertThat(tokenCountOf(userId)).isEqualTo(tokensAfterRotation); // aucune nouvelle session
        assertThat(reuseAlertsOf(userId)).isZero();
        // La session continue normalement avec la paire rendue
        assertThat(api.get("/api/v1/me", firstReplay.accessToken())).hasStatusOk();
        assertThat(refresh(firstReplay.refreshToken()).status()).isEqualTo(200);
    }

    @Test
    void anOldTokenPresentedAfterTheWindowRevokesTheSessionAndIsAudited() {
        Session session = newSession("apres-grace");
        String userId = userIdOf(session);
        Pair rotated = refresh(session.refreshToken());

        clock.advance(properties.refreshTokenGracePeriod());
        Pair reuse = refresh(session.refreshToken());

        assertThat(reuse.status()).isEqualTo(401);
        assertThat(reuseAlertsOf(userId)).isEqualTo(1);
        assertThat(refresh(rotated.refreshToken()).status()).isEqualTo(401); // toute la famille est révoquée
    }

    @Test
    void simultaneousRefreshesWithTheSameCookieAllReceiveTheSamePair() throws Exception {
        Session session = newSession("simultanes");
        String userId = userIdOf(session);

        List<Pair> pairs = simultaneously(SIMULTANEOUS_REFRESHES, () -> refresh(session.refreshToken()));

        assertThat(pairs).allSatisfy(pair -> assertThat(pair.status()).isEqualTo(200));
        assertThat(pairs).containsOnly(pairs.getFirst());
        assertThat(tokenCountOf(userId)).isEqualTo(2); // le jeton de la connexion et son seul successeur
        assertThat(reuseAlertsOf(userId)).isZero();
    }

    @Test
    void afterALogoutTheOldTokenHasNoGracePeriod() {
        Session session = newSession("deconnexion-grace");
        Pair rotated = refresh(session.refreshToken());
        assertThat(mockMvc.post()
                        .uri("/api/v1/auth/logout")
                        .cookie(new Cookie(ApiClient.REFRESH_COOKIE, rotated.refreshToken())))
                .hasStatus(204);

        assertThat(refresh(session.refreshToken()).status()).isEqualTo(401);
    }

    @Test
    void theKeptPairIsEncryptedThenErasedAfterTheWindow() {
        Session session = newSession("paire-chiffree");
        String userId = userIdOf(session);
        Pair rotated = refresh(session.refreshToken());

        byte[] storedRefreshToken = jdbcTemplate.queryForObject(
                "SELECT issued_refresh_token FROM core.refresh_tokens WHERE user_id = CAST(? AS uuid) AND successor_id IS NOT NULL",
                byte[].class,
                userId);
        assertThat(new String(storedRefreshToken, StandardCharsets.ISO_8859_1)).doesNotContain(rotated.refreshToken());

        clock.advance(properties.refreshTokenGracePeriod());
        purge.forgetPairsPastTheGracePeriod();

        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.refresh_tokens WHERE user_id = CAST(? AS uuid) AND issued_refresh_token IS NOT NULL",
                        Integer.class,
                        userId))
                .isZero();
    }

    /** Lance toutes les tâches au même instant et rend leurs résultats. */
    private static <T> List<T> simultaneously(int count, Callable<T> task) throws Exception {
        ExecutorService executor = Executors.newFixedThreadPool(count);
        CountDownLatch start = new CountDownLatch(1);
        try {
            List<Future<T>> futures = new ArrayList<>();
            for (int index = 0; index < count; index++) {
                futures.add(executor.submit(() -> {
                    start.await();
                    return task.call();
                }));
            }
            start.countDown();
            List<T> results = new ArrayList<>();
            for (Future<T> future : futures) {
                results.add(future.get(30, TimeUnit.SECONDS));
            }
            return results;
        } finally {
            executor.shutdownNow();
        }
    }
}

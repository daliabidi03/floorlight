package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.json.JsonMapper;

/**
 * Connexions simultanées d'un même compte (deux onglets, deux appareils, un double clic) : chacune
 * aboutit, et chaque échec compte pour le verrouillage (SEC-01). Défaut constaté en Phase 3 : la
 * seconde connexion échouait en erreur 500 (conflit de version sur la ligne du compte).
 */
@IntegrationTest
class ConcurrentLoginIntegrationTest {

    private static final String WRONG_PASSWORD = "ce n'est pas le bon mot de passe";
    private static final int SIMULTANEOUS_LOGINS = 4;

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private ApiClient api;

    @BeforeEach
    void createClient() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
    }

    private int loginStatus(String email, String password) {
        return api.post("/api/v1/auth/login", Map.of("email", email, "password", password))
                .getResponse()
                .getStatus();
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

    private String lastRegisteredUserId() {
        return jdbcTemplate.queryForObject(
                "SELECT target_id FROM core.audit_logs WHERE action = 'USER_REGISTERED' ORDER BY id DESC LIMIT 1",
                String.class);
    }

    @Test
    void simultaneousLoginsOfTheSameAccountAllSucceed() throws Exception {
        String email = api.registerVerifiedClient("connexions-simultanees", "Deux onglets");
        String userId = lastRegisteredUserId();

        List<Integer> statuses =
                simultaneously(SIMULTANEOUS_LOGINS, () -> loginStatus(email, ApiClient.STRONG_PASSWORD));

        assertThat(statuses).containsOnly(200);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.audit_logs WHERE action = 'LOGIN_SUCCEEDED' AND actor_id = CAST(? AS uuid)",
                        Integer.class,
                        userId))
                .isEqualTo(SIMULTANEOUS_LOGINS);
    }

    @Test
    void simultaneousWrongPasswordsAreEachCountedTowardsTheLock() throws Exception {
        String email = api.registerVerifiedClient("echecs-simultanes", "Attaque parallèle");
        String userId = lastRegisteredUserId();

        List<Integer> statuses = simultaneously(SIMULTANEOUS_LOGINS, () -> loginStatus(email, WRONG_PASSWORD));

        assertThat(statuses).containsOnly(401);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT failed_login_count FROM core.users WHERE id = CAST(? AS uuid)", Integer.class, userId))
                .isEqualTo(SIMULTANEOUS_LOGINS);
    }
}

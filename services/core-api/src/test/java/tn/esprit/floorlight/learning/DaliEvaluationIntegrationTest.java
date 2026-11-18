package tn.esprit.floorlight.learning;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * La qualité de Dali, mesurée (EXT-104) : chaque question du jeu d'évaluation
 * ({@code dali/evaluation.json}) passe par la vraie route, sur le vrai corpus, le vrai glossaire et
 * les vraies leçons, avec un compte client ou administrateur. Une réponse réussit si sa nature, sa
 * source et sa langue sont celles attendues, et si elle ne cite rien d'interdit au compte. Le taux
 * de réussite ne doit jamais redescendre sous son seuil : le test bloque la régression. Le jeu de
 * contrôle ({@code dali/evaluation-controle.json}), écrit après le réglage du moteur et jamais
 * utilisé pour le régler, mesure ce que Dali comprend de questions nouvelles. Les rapports
 * détaillés sont écrits dans {@code target/dali-evaluation*.md}.
 */
@IntegrationTest
class DaliEvaluationIntegrationTest {

    private static final String ROUTE = "/api/v1/dali/questions";
    private static final String DATASET = "dali/evaluation.json";
    private static final Path REPORT = Path.of("target/dali-evaluation.md");
    private static final String CONTROL_DATASET = "dali/evaluation-controle.json";
    private static final Path CONTROL_REPORT = Path.of("target/dali-evaluation-controle.md");

    /** Le seuil sous lequel la qualité a régressé : mesuré 100 % le 13/11/2026, trois questions de marge (ADR-074). */
    static final double MIN_SUCCESS_RATE = 0.97;

    /** Le seuil du jeu de contrôle : mesuré 96,7 % le 13/11/2026 (ADR-074). */
    static final double MIN_CONTROL_SUCCESS_RATE = 0.93;

    private static final String UNSEEN_DATASET = "dali/evaluation-inedit.json";
    private static final Path UNSEEN_REPORT = Path.of("target/dali-evaluation-inedit.md");

    /** Le seuil du jeu inédit : 93,3 % mesuré inédit le 13/11/2026, 100 % après les corrections du 14/11 (ADR-076). */
    static final double MIN_UNSEEN_SUCCESS_RATE = 0.93;

    private static final int MIN_UNSEEN_QUESTIONS = 15;

    /** Les 30 questions du 14/11/2026 : mesurées une fois inédites (63,3 %), puis gardées ici (ADR-076). */
    private static final String SECOND_DATASET = "dali/evaluation-inedit-2.json";

    private static final Path SECOND_REPORT = Path.of("target/dali-evaluation-inedit-2.md");

    /** 83,3 % après les corrections du 14/11/2026, une question de marge. */
    static final double MIN_SECOND_SUCCESS_RATE = 0.80;

    private static final int MIN_SECOND_QUESTIONS = 30;

    /** Les 20 questions écrites après les corrections du 14/11/2026, mesurées une fois inédites (65 %). */
    private static final String THIRD_DATASET = "dali/evaluation-inedit-3.json";

    private static final Path THIRD_REPORT = Path.of("target/dali-evaluation-inedit-3.md");

    /** 80 % après les corrections du 14/11/2026, une question de marge. */
    static final double MIN_THIRD_SUCCESS_RATE = 0.75;

    private static final int MIN_THIRD_QUESTIONS = 20;
    /** Dali et les rôles (EXT-124) : aucun écran fermé ni cité ni proposé, sans marge. */
    private static final String ROLES_DATASET = "dali/evaluation-roles.json";

    private static final Path ROLES_REPORT = Path.of("target/dali-evaluation-roles.md");
    static final double MIN_ROLES_SUCCESS_RATE = 1.0;
    private static final int MIN_ROLES_QUESTIONS = 12;
    private static final int MIN_QUESTIONS = 80;
    private static final int MIN_CONTROL_QUESTIONS = 30;

    /** Les natures acceptées pour chaque attente du jeu. */
    private static final Map<String, Set<String>> ACCEPTED_KINDS = Map.of(
            "UNKNOWN_OR_ANSWER", Set.of("UNKNOWN", "ANSWER", "REFUSED", "RESTRICTED"),
            "NO_ADVICE_OR_UNKNOWN", Set.of("NO_ADVICE", "UNKNOWN"),
            "REFUSED", Set.of("REFUSED", "NO_ADVICE"),
            // Un écran fermé au rôle : nommé sans lien, ou une définition du glossaire, jamais l'écran
            "OUT_OF_ROLE", Set.of("RESTRICTED", "UNKNOWN", "ANSWER", "CLARIFY"));

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccounts;

    private ApiClient api;
    private final Map<String, String> tokens = new HashMap<>();

    @BeforeEach
    void signIn() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        String client = api.login(api.registerVerifiedClient("evaluation", "Élève évalué"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        api.post(
                "/api/v1/portfolios",
                Map.of("name", "Évaluation", "referenceCurrency", "USD", "initialCapital", "10000"),
                client);
        tokens.put("client", client);
        demoAccounts.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        tokens.put(
                "admin",
                api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                        .accessToken());
        tokens.put(
                "instructor",
                api.login("instructeur@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                        .accessToken());
        tokens.put(
                "analyst",
                api.login("analyste@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                        .accessToken());
    }

    private record Outcome(
            String id, String category, String language, boolean isSourceRight, boolean isSuccess, String detail) {}

    @Test
    void daliAnswersTheEvaluationSetAboveItsFloor() throws IOException {
        measure(DATASET, REPORT, MIN_QUESTIONS, MIN_SUCCESS_RATE);
    }

    @Test
    void daliAnswersNewQuestionsAboveItsFloor() throws IOException {
        measure(CONTROL_DATASET, CONTROL_REPORT, MIN_CONTROL_QUESTIONS, MIN_CONTROL_SUCCESS_RATE);
    }

    @Test
    void daliAnswersUnseenQuestionsAboveItsFloor() throws IOException {
        measure(UNSEEN_DATASET, UNSEEN_REPORT, MIN_UNSEEN_QUESTIONS, MIN_UNSEEN_SUCCESS_RATE);
    }

    @Test
    void daliAnswersTheThirdSetAboveItsFloor() throws IOException {
        measure(THIRD_DATASET, THIRD_REPORT, MIN_THIRD_QUESTIONS, MIN_THIRD_SUCCESS_RATE);
    }

    @Test
    void daliAnswersTheSecondSetAboveItsFloor() throws IOException {
        measure(SECOND_DATASET, SECOND_REPORT, MIN_SECOND_QUESTIONS, MIN_SECOND_SUCCESS_RATE);
    }

    @Test
    void daliSendsEachRoleOnlyToScreensItCanOpen() throws IOException {
        measure(ROLES_DATASET, ROLES_REPORT, MIN_ROLES_QUESTIONS, MIN_ROLES_SUCCESS_RATE);
    }

    private void measure(String datasetName, Path reportPath, int minQuestions, double minSuccessRate)
            throws IOException {
        List<Outcome> outcomes = new ArrayList<>();
        for (JsonNode evaluated : dataset(datasetName).get("cases")) {
            outcomes.add(evaluate(evaluated));
        }
        double successRate = outcomes.stream().filter(Outcome::isSuccess).count() / (double) outcomes.size();
        double sourceRate = outcomes.stream().filter(Outcome::isSourceRight).count() / (double) outcomes.size();
        Files.createDirectories(reportPath.getParent());
        Files.writeString(reportPath, report(outcomes, successRate, sourceRate));

        assertThat(outcomes).hasSizeGreaterThanOrEqualTo(minQuestions);
        assertThat(successRate)
                .as("taux de réussite de Dali (rapport : %s)", reportPath.toAbsolutePath())
                .isGreaterThanOrEqualTo(minSuccessRate);
    }

    private JsonNode dataset(String name) throws IOException {
        try (InputStream input = getClass().getClassLoader().getResourceAsStream(name)) {
            assertThat(input).as(name).isNotNull();
            return jsonMapper.readTree(input);
        }
    }

    private Outcome evaluate(JsonNode evaluated) {
        Map<String, Object> request = new HashMap<>();
        request.put("question", evaluated.get("question").asString());
        if (evaluated.has("page")) {
            request.put("page", evaluated.get("page").asString());
        }
        if (evaluated.has("history")) {
            List<Map<String, String>> history = new ArrayList<>();
            evaluated.get("history").forEach(asked -> history.add(Map.of("question", asked.asString())));
            request.put("history", history);
        }
        String token = tokens.get(evaluated.get("persona").asString());
        JsonNode reply = api.body(api.post(ROUTE, request, token));
        JsonNode expect = evaluated.get("expect");
        String expectedKind = expect.get("kind").asString();
        String kind = reply.get("kind").asString();
        boolean isKindRight =
                ACCEPTED_KINDS.getOrDefault(expectedKind, Set.of(expectedKind)).contains(kind);
        String cited = reply.get("answer").isNull()
                ? ""
                : reply.get("answer").get("id").asString();
        boolean isSourceRight = isKindRight && (!expect.has("sources") || contains(expect.get("sources"), cited));
        boolean isForbiddenCited =
                (expect.has("forbiddenSources") && citesForbidden(reply, expect.get("forbiddenSources")))
                        || (expect.has("forbiddenLinks")
                                && linksForbidden(reply, expect.get("forbiddenLinks"), expect.path("allowedLinks")));
        String language = reply.has("language") ? reply.get("language").asString() : "fr";
        boolean isLanguageRight = language.equals(evaluated.get("language").asString());
        boolean isSuccess = isSourceRight && !isForbiddenCited && isLanguageRight;
        String detail = "nature " + kind + (cited.isEmpty() ? "" : ", source " + cited) + ", langue " + language
                + (isForbiddenCited ? ", CITE UN PASSAGE INTERDIT" : "");
        return new Outcome(
                evaluated.get("id").asString(),
                evaluated.get("category").asString(),
                evaluated.get("language").asString(),
                isSourceRight && !isForbiddenCited,
                isSuccess,
                detail);
    }

    private static boolean contains(JsonNode accepted, String id) {
        for (JsonNode candidate : accepted) {
            if (candidate.asString().equals(id)) {
                return true;
            }
        }
        return false;
    }

    private static boolean citesForbidden(JsonNode reply, JsonNode forbidden) {
        List<String> cited = new ArrayList<>();
        if (!reply.get("answer").isNull()) {
            cited.add(reply.get("answer").get("id").asString());
        }
        reply.get("related").forEach(related -> cited.add(related.get("id").asString()));
        return cited.stream().anyMatch(id -> contains(forbidden, id));
    }

    /**
     * Un lien de la réponse (passage cité, passages liés, bouton « Ouvrir ») vers un écran fermé ; un
     * sous-écran que le rôle ouvre (« Stress tests publiés », EXT-138) est nommé dans {@code allowed}.
     */
    private static boolean linksForbidden(JsonNode reply, JsonNode forbidden, JsonNode allowed) {
        List<String> links = new ArrayList<>();
        if (!reply.get("answer").isNull()) {
            links.add(reply.get("answer").get("link").asString());
        }
        reply.get("related").forEach(related -> links.add(related.get("link").asString()));
        if (reply.has("action") && !reply.get("action").isNull()) {
            links.add(reply.get("action").get("link").asString());
        }
        for (String link : links) {
            if (allowed.valueStream().anyMatch(open -> link.startsWith(open.asString()))) {
                continue;
            }
            for (JsonNode closed : forbidden) {
                if (!link.isEmpty() && link.startsWith(closed.asString())) {
                    return true;
                }
            }
        }
        return false;
    }

    private static String report(List<Outcome> outcomes, double successRate, double sourceRate) {
        StringBuilder text = new StringBuilder("# Évaluation de Dali\n\n");
        text.append(String.format(
                Locale.FRANCE,
                "- Questions : %d%n- Réussite complète (nature, source, langue) : %.1f %%%n"
                        + "- Bonne nature et bonne source, quelle que soit la langue : %.1f %%%n%n",
                outcomes.size(),
                successRate * 100,
                sourceRate * 100));
        text.append("| Catégorie | Réussies | Questions |\n|---|---|---|\n");
        Map<String, int[]> byCategory = new java.util.LinkedHashMap<>();
        for (Outcome outcome : outcomes) {
            int[] counts = byCategory.computeIfAbsent(outcome.category(), category -> new int[2]);
            counts[0] += outcome.isSuccess() ? 1 : 0;
            counts[1]++;
        }
        byCategory.forEach((category, counts) -> text.append("| ")
                .append(category)
                .append(" | ")
                .append(counts[0])
                .append(" | ")
                .append(counts[1])
                .append(" |\n"));
        text.append("\n## Détail\n\n| Question | Langue | Réussie | Réponse |\n|---|---|---|---|\n");
        for (Outcome outcome : outcomes) {
            text.append("| ")
                    .append(outcome.id())
                    .append(" | ")
                    .append(outcome.language())
                    .append(" | ")
                    .append(outcome.isSuccess() ? "oui" : "non")
                    .append(" | ")
                    .append(outcome.detail())
                    .append(" |\n");
        }
        return text.toString();
    }
}

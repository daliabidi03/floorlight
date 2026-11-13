package tn.esprit.floorlight.learning.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Académie sur une vraie base (FOR-01, FOR-02, CTX-03, ADR-023) : le contenu chargé par la migration
 * V40, servi aux comptes qui ont {@code academy:learn}, et relié au glossaire dans les deux sens.
 */
@IntegrationTest
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class AcademyIntegrationTest {

    /** Les mécanismes pratiqués dans le simulateur, chacun expliqué par une leçon (CTX-03). */
    private static final List<String> PRACTISED_MECHANISMS = List.of(
            "market-order",
            "limit-order",
            "stop-order",
            "bid-ask-spread",
            "brokerage-fee",
            "slippage",
            "stop-loss",
            "take-profit",
            "trailing-stop",
            "portfolio",
            "average-price",
            "unrealized-pnl",
            "realized-pnl",
            "volatility",
            "max-drawdown",
            "value-at-risk",
            "sharpe-ratio",
            "diversification-score",
            "backtest",
            "look-ahead-bias",
            "moving-average-crossover",
            "rsi");

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    private ApiClient api;
    private String accessToken;

    @BeforeAll
    void openAClientSession() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        String email = api.registerVerifiedClient("academie", "Élève de l'Académie");
        accessToken = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();
    }

    private JsonNode courses() {
        MvcTestResult result = api.get("/api/v1/courses", accessToken);
        assertThat(result).hasStatusOk();
        return api.body(result).get("courses");
    }

    private JsonNode lesson(String slug) {
        MvcTestResult result = api.get("/api/v1/lessons/" + slug, accessToken);
        assertThat(result).hasStatusOk();
        return api.body(result);
    }

    @Test
    void aVisitorSeesThePlanOfThePublishedLessonsWithoutAnyLessonContent() {
        MvcTestResult result = mockMvc.get().uri("/api/v1/public/academy").exchange();

        // Aperçu public (ADR-029 D2) : sans jeton, mis en cache, le même plan que les connectés
        assertThat(result).hasStatusOk();
        assertThat(result.getResponse().getHeader("Cache-Control")).isEqualTo("max-age=300, public");
        JsonNode publicCourses = api.body(result).get("courses");
        assertThat(publicCourses).isEqualTo(courses());
        // Le plan seulement : ni sections, ni quiz, ni progression
        assertThat(api.body(result).toString()).doesNotContain("sections", "quiz", "progress", "bestScore");
    }

    @Test
    void aVisitorReadsOneSampleLessonTheFirstOfTheFirstCourseAndNoOther() {
        MvcTestResult result =
                mockMvc.get().uri("/api/v1/public/academy/sample-lesson").exchange();

        // Une leçon d'exemple (EXT-97) : complète, sans jeton, mise en cache ; ni quiz ni progression
        assertThat(result).hasStatusOk();
        assertThat(result.getResponse().getHeader("Cache-Control")).isEqualTo("max-age=300, public");
        JsonNode lesson = api.body(result);
        String firstSlug = courses().get(0).get("lessons").get(0).get("slug").asString();
        assertThat(lesson.get("slug").asString()).isEqualTo(firstSlug);
        assertThat(lesson.get("position").asInt()).isEqualTo(1);
        assertThat(lesson.get("sections")).isNotEmpty();
        assertThat(lesson.toString()).doesNotContain("bestScore", "progress");
        // Les autres leçons restent réservées aux connectés
        assertThat(mockMvc.get().uri("/api/v1/lessons/{slug}", firstSlug).exchange())
                .hasStatus(401);
    }

    @Test
    void theAcademyNeedsASession() {
        assertThat(mockMvc.get().uri("/api/v1/courses").exchange()).hasStatus(401);
        assertThat(mockMvc.get().uri("/api/v1/lessons/la-salle-de-marche").exchange())
                .hasStatus(401);
    }

    @Test
    void threeCoursesInOrderWithAtLeastSixLessonsEach() {
        JsonNode courses = courses();

        List<String> levels = new ArrayList<>();
        courses.forEach(course -> levels.add(course.get("level").asString()));
        assertThat(levels).containsExactly("BEGINNER", "INTERMEDIATE", "ADVANCED");
        courses.forEach(course -> assertThat(course.get("lessons").size()).isGreaterThanOrEqualTo(6));
    }

    @Test
    void eachAssetClassHasACompleteSheet() {
        Map<String, String> sheetByClass = new HashMap<>();
        courses()
                .forEach(course -> course.get("lessons").forEach(lesson -> {
                    if (!lesson.get("assetClass").isNull()) {
                        sheetByClass.put(
                                lesson.get("assetClass").asString(),
                                lesson.get("slug").asString());
                    }
                }));

        assertThat(sheetByClass).containsOnlyKeys("EQUITY", "BOND", "COMMODITY", "FOREX");
        for (String slug : sheetByClass.values()) {
            List<String> headings = new ArrayList<>();
            lesson(slug)
                    .get("sections")
                    .forEach(section -> headings.add(section.get("heading").asString()));
            assertThat(headings).containsExactly("Définition", "Fonctionnement", "Risques", "Exemple chiffré");
        }
    }

    @Test
    void aLessonComesWithItsDiagramItsSimulatorLinkAndItsNeighbours() {
        JsonNode lesson = lesson("passer-son-premier-ordre");

        assertThat(lesson.get("level").asString()).isEqualTo("BEGINNER");
        assertThat(lesson.get("courseTitle").asString()).isEqualTo("Débutant");
        assertThat(lesson.get("diagram").get("type").asString()).isEqualTo("ORDER_TYPES");
        assertThat(lesson.get("diagram").get("parameters").get("limitPrice").decimalValue())
                .isEqualByComparingTo("70.00");
        assertThat(lesson.get("simulatorLink").get("path").asString()).isEqualTo("/trade?symbol=KO");
        assertThat(lesson.get("previous").get("slug").asString()).isEqualTo("lire-un-prix");
        assertThat(lesson.get("next").get("slug").asString()).isEqualTo("suivre-son-portefeuille");
        assertThat(lesson.get("position").asInt())
                .isEqualTo(lesson.get("lessonCount").asInt() - 1);
    }

    @Test
    void theFirstLessonOfACourseHasNoPreviousOne() {
        JsonNode first = lesson("la-salle-de-marche");

        assertThat(first.get("position").asInt()).isEqualTo(1);
        assertThat(first.get("previous").isNull()).isTrue();
    }

    @Test
    void anUnknownLessonIsANotFoundProblem() {
        MvcTestResult result = api.get("/api/v1/lessons/lecon-inconnue", accessToken);

        assertThat(result).hasStatus(404);
        assertThat(api.body(result).get("code").asString()).isEqualTo("LESSON_NOT_FOUND");
    }

    @Test
    void everyPractisedMechanismLinksToTheLessonThatExplainsIt() {
        MvcTestResult result = mockMvc.get().uri("/api/v1/glossary").exchange();
        Map<String, String> lessonByTerm = new HashMap<>();
        api.body(result).get("terms").forEach(term -> {
            if (!term.get("lessonSlug").isNull()) {
                lessonByTerm.put(
                        term.get("code").asString(), term.get("lessonSlug").asString());
            }
        });

        assertThat(lessonByTerm).containsKeys(PRACTISED_MECHANISMS.toArray(String[]::new));
        assertThat(lessonByTerm).containsEntry("stop-loss", "stop-loss-et-take-profit");
        // Un terme cité par deux leçons renvoie à la première, parcours après parcours
        assertThat(lessonByTerm).containsEntry("bid-ask-spread", "lire-un-prix");
    }
}

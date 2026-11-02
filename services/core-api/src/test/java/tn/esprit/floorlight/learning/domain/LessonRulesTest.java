package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

/** Les règles du contenu de l'Académie (ADR-023 D2) : un contenu invalide n'arrive jamais en base. */
class LessonRulesTest {

    private static final LessonBlock PARAGRAPH = new LessonBlock(BlockKind.PARAGRAPH, "Un texte.", null);
    private static final LessonDiagram SPREAD = new LessonDiagram(
            DiagramType.BID_ASK_SPREAD,
            null,
            "USD",
            "Une légende.",
            Map.of("bid", new BigDecimal("71.20"), "ask", new BigDecimal("71.26"), "quantity", BigDecimal.TEN),
            null);
    private static final SimulatorLink TRADE = new SimulatorLink("Passer un ordre", "/trade?symbol=KO");

    private static Lesson lesson(String slug, LessonAssetClass assetClass, List<LessonSection> sections) {
        return new Lesson(
                slug,
                "Titre",
                "Résumé.",
                6,
                assetClass,
                List.of("Une compétence"),
                List.of("bid-ask-spread"),
                sections,
                SPREAD,
                TRADE);
    }

    private static Lesson lesson(String slug) {
        return lesson(slug, null, List.of(new LessonSection("Une section", List.of(PARAGRAPH))));
    }

    private static List<LessonSection> sheetSections() {
        return Lesson.SHEET_SECTIONS.stream()
                .map(heading -> new LessonSection(heading, List.of(PARAGRAPH)))
                .toList();
    }

    private static Course course(CourseLevel level, String prefix) {
        List<Lesson> lessons = new ArrayList<>();
        for (int index = 1; index <= Course.MIN_LESSONS; index++) {
            lessons.add(lesson(prefix + "-" + index));
        }
        return new Course(level, "Titre", "Résumé.", lessons);
    }

    @Nested
    class Blocks {

        @Test
        void aParagraphHasTextAndNoList() {
            assertThatThrownBy(() -> new LessonBlock(BlockKind.PARAGRAPH, " ", null))
                    .hasMessageContaining("texte manquant");
            assertThatThrownBy(() -> new LessonBlock(BlockKind.KEY_POINT, "À retenir.", List.of("x")))
                    .hasMessageContaining("pas de liste");
        }

        @Test
        void aNumericExampleHasATitleStepsAndAtLeastOneFigure() {
            assertThatThrownBy(() -> new LessonBlock(BlockKind.EXAMPLE, "Exemple", List.of("Sans chiffre.")))
                    .hasMessageContaining("aucun chiffre");
            assertThatCode(() -> new LessonBlock(BlockKind.EXAMPLE, "Exemple", List.of("50 × 20 = 1 000 TND.")))
                    .doesNotThrowAnyException();
        }

        @Test
        void aListHasItemsAndNoText() {
            assertThatThrownBy(() -> new LessonBlock(BlockKind.BULLETS, null, List.of()))
                    .hasMessageContaining("Liste vide");
            assertThatThrownBy(() -> new LessonBlock(BlockKind.BULLETS, "Texte", List.of("a")))
                    .hasMessageContaining("pas de texte");
        }
    }

    @Nested
    class Diagrams {

        @Test
        void everyStartingValueTheDiagramReadsIsRequired() {
            assertThatThrownBy(() -> new LessonDiagram(
                            DiagramType.BID_ASK_SPREAD, null, "USD", "Légende.", Map.of("bid", BigDecimal.ONE), null))
                    .hasMessageContaining("[ask, quantity]");
        }

        @Test
        void aVariantMustBeOneOfTheTypes() {
            Map<String, BigDecimal> option =
                    Map.of("strike", BigDecimal.TEN, "premium", BigDecimal.ONE, "spot", BigDecimal.TEN);
            assertThatThrownBy(() -> new LessonDiagram(DiagramType.OPTION_PAYOFF, "SWAP", null, "L.", option, null))
                    .hasMessageContaining("variante inconnue");
            assertThatCode(() -> new LessonDiagram(DiagramType.OPTION_PAYOFF, "PUT", null, "L.", option, null))
                    .doesNotThrowAnyException();
            assertThatThrownBy(() ->
                            new LessonDiagram(DiagramType.BID_ASK_SPREAD, "PUT", null, "L.", SPREAD.parameters(), null))
                    .hasMessageContaining("variante inconnue");
        }

        @Test
        void aCurrencyDiagramNamesItsPair() {
            Map<String, BigDecimal> exchange =
                    Map.of("amount", BigDecimal.TEN, "rate", BigDecimal.ONE, "rateChange", BigDecimal.ONE);
            assertThatThrownBy(() -> new LessonDiagram(DiagramType.FX_CONVERSION, null, "TND", "L.", exchange, null))
                    .hasMessageContaining("variante inconnue");
            assertThatCode(() -> new LessonDiagram(DiagramType.FX_CONVERSION, "EUR/TND", "TND", "L.", exchange, null))
                    .doesNotThrowAnyException();
        }

        @Test
        void movingAveragesNeedASeriesAtLeastAsLongAsTheLongPeriod() {
            Map<String, BigDecimal> periods = Map.of("shortPeriod", BigDecimal.TWO, "longPeriod", new BigDecimal("4"));
            assertThatThrownBy(() -> new LessonDiagram(
                            DiagramType.MOVING_AVERAGE,
                            null,
                            null,
                            "L.",
                            periods,
                            List.of(BigDecimal.ONE, BigDecimal.TWO)))
                    .hasMessageContaining("série plus courte");
        }
    }

    @Nested
    class Links {

        @Test
        void aLessonLinksOnlyToAScreenOfTheApplication() {
            assertThatCode(() -> new SimulatorLink("Marchés", "/markets#economie"))
                    .doesNotThrowAnyException();
            assertThatCode(() -> new SimulatorLink("Fiche", "/markets/UST-2028"))
                    .doesNotThrowAnyException();
            assertThatThrownBy(() -> new SimulatorLink("Ailleurs", "https://exemple.com"))
                    .hasMessageContaining("écran inconnu");
            assertThatThrownBy(() -> new SimulatorLink("Admin", "/admin/users")).hasMessageContaining("écran inconnu");
            assertThatThrownBy(() -> new SimulatorLink("Piège", "//exemple.com"))
                    .hasMessageContaining("écran inconnu");
        }
    }

    @Nested
    class Lessons {

        @Test
        void anAssetClassSheetHasTheFourPartsInOrder() {
            assertThatCode(() -> lesson("fiche-actions", LessonAssetClass.EQUITY, sheetSections()))
                    .doesNotThrowAnyException();
            List<LessonSection> withoutRisks = sheetSections().stream()
                    .filter(section -> !section.heading().equals("Risques"))
                    .toList();
            assertThatThrownBy(() -> lesson("fiche-actions", LessonAssetClass.EQUITY, withoutRisks))
                    .hasMessageContaining("une fiche a les parties");
        }

        @Test
        void aLessonIsShort() {
            assertThatThrownBy(() -> new Lesson(
                            "longue",
                            "Titre",
                            "Résumé.",
                            45,
                            null,
                            List.of("c"),
                            List.of("g"),
                            List.of(new LessonSection("S", List.of(PARAGRAPH))),
                            SPREAD,
                            TRADE))
                    .hasMessageContaining("de 1 à 15 minutes");
        }

        @Test
        void aQuizHasAtLeastFiveQuestionsWithAValidAnswerAndAnExplanation() {
            QuizQuestion question = new QuizQuestion("Question ?", List.of("a", "b", "c"), 1, "Parce que b.");
            assertThatThrownBy(() -> new LessonQuiz("lecon", List.of(question, question)))
                    .hasMessageContaining("au moins 5");
            assertThatThrownBy(() -> new QuizQuestion("Question ?", List.of("a", "b", "c"), 3, "x"))
                    .hasMessageContaining("hors de la liste");
            assertThatThrownBy(() -> new QuizQuestion("Question ?", List.of("a", "a", "c"), 0, "x"))
                    .hasMessageContaining("identiques");
            assertThatThrownBy(() -> new QuizQuestion("Question ?", List.of("a", "b", "c"), 0, " "))
                    .hasMessageContaining("explication");
        }
    }

    @Nested
    class Content {

        private List<Course> threeCourses() {
            Course beginner = course(CourseLevel.BEGINNER, "debutant");
            List<Lesson> withSheets = new ArrayList<>(beginner.lessons());
            int index = 0;
            for (LessonAssetClass assetClass : LessonAssetClass.values()) {
                withSheets.set(
                        index++, lesson("fiche-" + assetClass.name().toLowerCase(), assetClass, sheetSections()));
            }
            return List.of(
                    new Course(CourseLevel.BEGINNER, "Débutant", "Résumé.", withSheets),
                    course(CourseLevel.INTERMEDIATE, "intermediaire"),
                    course(CourseLevel.ADVANCED, "avance"));
        }

        @Test
        void aCourseHasAtLeastSixLessons() {
            assertThatThrownBy(() -> new Course(CourseLevel.BEGINNER, "T", "R.", List.of(lesson("seule"))))
                    .hasMessageContaining("au moins 6 leçons");
        }

        @Test
        void theThreeCoursesComeInOrderWithOneSheetPerAssetClass() {
            List<Course> courses = threeCourses();
            assertThat(new AcademyContent(courses).lessons()).hasSize(18);
            assertThatThrownBy(() -> new AcademyContent(List.of(courses.get(1), courses.get(0), courses.get(2))))
                    .hasMessageContaining("dans l'ordre");
            assertThatThrownBy(() -> new AcademyContent(
                            List.of(course(CourseLevel.BEGINNER, "debutant"), courses.get(1), courses.get(2))))
                    .hasMessageContaining("Une fiche par classe");
        }

        @Test
        void aLessonSlugIsUniqueAcrossCourses() {
            List<Course> courses = threeCourses();
            Course duplicated = course(CourseLevel.ADVANCED, "intermediaire");
            assertThatThrownBy(() -> new AcademyContent(List.of(courses.get(0), courses.get(1), duplicated)))
                    .hasMessageContaining("Leçon en double");
        }

        @Test
        void everyGlossaryWordOfALessonExists() {
            AcademyContent content = new AcademyContent(threeCourses());
            assertThatCode(() -> content.requireGlossaryCodes(Set.of("bid-ask-spread")))
                    .doesNotThrowAnyException();
            assertThatThrownBy(() -> content.requireGlossaryCodes(Set.of("volatility")))
                    .hasMessageContaining("[bid-ask-spread]");
        }
    }
}

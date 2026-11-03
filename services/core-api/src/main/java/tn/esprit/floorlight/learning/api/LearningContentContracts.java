package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import tn.esprit.floorlight.learning.api.AcademyContracts.LessonDiagramResponse;
import tn.esprit.floorlight.learning.api.AcademyContracts.LessonSectionResponse;
import tn.esprit.floorlight.learning.api.AcademyContracts.SimulatorLinkResponse;
import tn.esprit.floorlight.learning.application.LessonContentService.LessonDetail;
import tn.esprit.floorlight.learning.domain.BlockKind;
import tn.esprit.floorlight.learning.domain.ContentCheck;
import tn.esprit.floorlight.learning.domain.CourseLevel;
import tn.esprit.floorlight.learning.domain.DiagramType;
import tn.esprit.floorlight.learning.domain.Exercise;
import tn.esprit.floorlight.learning.domain.ExerciseCheck;
import tn.esprit.floorlight.learning.domain.ExerciseInput;
import tn.esprit.floorlight.learning.domain.LearningContents.CourseText;
import tn.esprit.floorlight.learning.domain.LearningContents.EditableExercise;
import tn.esprit.floorlight.learning.domain.LearningContents.EditableQuestion;
import tn.esprit.floorlight.learning.domain.LearningContents.LessonEntry;
import tn.esprit.floorlight.learning.domain.Lesson;
import tn.esprit.floorlight.learning.domain.LessonAssetClass;
import tn.esprit.floorlight.learning.domain.LessonBlock;
import tn.esprit.floorlight.learning.domain.LessonDiagram;
import tn.esprit.floorlight.learning.domain.LessonInput;
import tn.esprit.floorlight.learning.domain.LessonLifecycle;
import tn.esprit.floorlight.learning.domain.LessonSection;
import tn.esprit.floorlight.learning.domain.LessonStatus;
import tn.esprit.floorlight.learning.domain.SimulatorLink;

/**
 * Contrats de l'éditeur des contenus pédagogiques (ADM-03, ADR-027) : le contenu d'une leçon a la
 * même forme qu'à la lecture par un élève ; les nombres d'un schéma sont des décimaux exacts.
 */
final class LearningContentContracts {

    private LearningContentContracts() {}

    // --- Catalogue de l'éditeur (D1) ---------------------------------------------------------

    record CourseTextResponse(CourseLevel level, String title, String summary) {

        static CourseTextResponse of(CourseText course) {
            return new CourseTextResponse(course.level(), course.title(), course.summary());
        }
    }

    record DiagramKindResponse(DiagramType type, List<String> parameterNames, List<String> variants) {}

    record ExerciseCheckKindResponse(ExerciseCheck check, List<String> parameterNames, boolean needsAssetClass) {}

    record CatalogueResponse(
            List<CourseTextResponse> courses,
            List<DiagramKindResponse> diagramTypes,
            List<ExerciseCheckKindResponse> exerciseChecks,

            @Schema(description = "Écrans où peut mener « Essayer dans le simulateur » (avec ou sans paramètres)")
            List<String> simulatorScreens,

            @Schema(description = "Questions actives qu'exige la publication d'une leçon (FOR-08)")
            int minQuizQuestions) {

        static CatalogueResponse of(List<CourseText> courses) {
            return new CatalogueResponse(
                    courses.stream().map(CourseTextResponse::of).toList(),
                    Arrays.stream(DiagramType.values())
                            .map(type -> new DiagramKindResponse(type, type.parameterNames(), type.variants()))
                            .toList(),
                    Arrays.stream(ExerciseCheck.values())
                            .map(check -> new ExerciseCheckKindResponse(
                                    check, check.parameterNames(), check.needsAssetClass()))
                            .toList(),
                    SimulatorLink.SCREENS,
                    LessonLifecycle.MIN_QUIZ_QUESTIONS);
        }
    }

    // --- Liste et détail ---------------------------------------------------------------------

    record LessonEntryResponse(
            CourseLevel level,
            int position,
            String slug,
            String title,
            LessonStatus status,
            int version,
            int activeQuestions,
            int activeExercises,
            @Schema(types = {"string", "null"}) LessonAssetClass assetClass,
            Instant updatedAt) {

        static LessonEntryResponse of(LessonEntry entry) {
            return new LessonEntryResponse(
                    entry.level(),
                    entry.position(),
                    entry.slug(),
                    entry.title(),
                    entry.status(),
                    entry.version(),
                    entry.activeQuestions(),
                    entry.activeExercises(),
                    entry.assetClass(),
                    entry.updatedAt());
        }
    }

    record LessonEntriesResponse(List<LessonEntryResponse> lessons) {

        static LessonEntriesResponse of(List<LessonEntry> entries) {
            return new LessonEntriesResponse(
                    entries.stream().map(LessonEntryResponse::of).toList());
        }
    }

    record QuestionResponse(
            int position,
            String prompt,
            List<String> choices,
            int answerIndex,
            String explanation,

            @Schema(
                    types = {"string", "null"},
                    description = "Nul tant que la question est posée")
            Instant archivedAt) {

        static QuestionResponse of(EditableQuestion question) {
            return new QuestionResponse(
                    question.position(),
                    question.question().prompt(),
                    question.question().choices(),
                    question.question().answerIndex(),
                    question.question().explanation(),
                    question.archivedAt());
        }
    }

    record ExerciseContentResponse(
            String code,
            int position,
            String title,
            String instructions,
            ExerciseCheck check,
            Map<String, BigDecimal> parameters,
            @Schema(types = {"string", "null"}) LessonAssetClass assetClass,
            SimulatorLinkResponse simulatorLink,
            @Schema(types = {"string", "null"}) Instant archivedAt) {

        static ExerciseContentResponse of(EditableExercise editable) {
            Exercise exercise = editable.exercise();
            return new ExerciseContentResponse(
                    exercise.code(),
                    editable.position(),
                    exercise.title(),
                    exercise.instructions(),
                    exercise.check(),
                    exercise.parameters(),
                    exercise.assetClass(),
                    new SimulatorLinkResponse(
                            exercise.simulatorLink().label(),
                            exercise.simulatorLink().path()),
                    editable.archivedAt());
        }
    }

    record LessonDetailResponse(
            String slug,
            CourseLevel level,
            int position,
            LessonStatus status,

            @Schema(description = "À renvoyer avec une modification : un changement fait entre-temps est refusé (409)")
            int version,

            Instant updatedAt,
            String title,
            String summary,
            int durationMinutes,
            @Schema(types = {"string", "null"}) LessonAssetClass assetClass,
            List<String> skills,
            List<String> glossaryCodes,
            List<LessonSectionResponse> sections,
            LessonDiagramResponse diagram,
            SimulatorLinkResponse simulatorLink,
            List<QuestionResponse> questions,
            List<ExerciseContentResponse> exercises) {

        static LessonDetailResponse of(LessonDetail detail) {
            Lesson lesson = detail.lesson().placed().lesson();
            return new LessonDetailResponse(
                    lesson.slug(),
                    detail.lesson().placed().level(),
                    detail.lesson().placed().position(),
                    detail.lesson().status(),
                    detail.lesson().version(),
                    detail.lesson().updatedAt(),
                    lesson.title(),
                    lesson.summary(),
                    lesson.durationMinutes(),
                    lesson.assetClass(),
                    lesson.skills(),
                    lesson.glossaryCodes(),
                    lesson.sections().stream().map(LessonSectionResponse::of).toList(),
                    LessonDiagramResponse.of(lesson.diagram()),
                    new SimulatorLinkResponse(
                            lesson.simulatorLink().label(),
                            lesson.simulatorLink().path()),
                    detail.questions().stream().map(QuestionResponse::of).toList(),
                    detail.exercises().stream().map(ExerciseContentResponse::of).toList());
        }
    }

    // --- Demandes ----------------------------------------------------------------------------

    record CourseRequest(String title, String summary) {}

    record BlockRequest(@NotNull BlockKind kind, String text, List<String> items) {

        LessonBlock toBlock() {
            return new LessonBlock(kind, text == null || text.isBlank() ? null : text.strip(), items);
        }
    }

    record SectionRequest(String heading, List<@Valid BlockRequest> blocks) {

        LessonSection toSection() {
            return new LessonSection(
                    heading == null ? null : heading.strip(),
                    blocks == null
                            ? null
                            : blocks.stream().map(BlockRequest::toBlock).toList());
        }
    }

    record DiagramRequest(
            @NotNull DiagramType type,
            String variant,
            String currency,
            String caption,
            Map<String, BigDecimal> parameters,
            List<BigDecimal> series) {

        LessonDiagram toDiagram() {
            return new LessonDiagram(
                    type,
                    variant == null || variant.isBlank() ? null : variant,
                    currency == null || currency.isBlank() ? null : currency,
                    caption == null ? null : caption.strip(),
                    parameters,
                    series);
        }
    }

    record LinkRequest(String label, String path) {

        SimulatorLink toLink() {
            return new SimulatorLink(label == null ? null : label.strip(), path == null ? null : path.strip());
        }
    }

    /** Le contenu d'une leçon, tel que le formateur l'écrit. */
    record LessonFields(
            String title,
            String summary,
            @Min(1) int durationMinutes,
            List<String> skills,
            List<String> glossaryCodes,
            List<@Valid SectionRequest> sections,
            @Valid DiagramRequest diagram,
            LinkRequest simulatorLink) {

        /** Les blocs, le schéma et le lien vérifiés par le domaine : un refus est expliqué (400). */
        LessonInput toInput() {
            return ContentCheck.accepted(
                    "LESSON_INVALID",
                    () -> new LessonInput(
                            title,
                            summary,
                            durationMinutes,
                            stripped(skills),
                            glossaryCodes,
                            sections == null
                                    ? null
                                    : sections.stream()
                                            .map(SectionRequest::toSection)
                                            .toList(),
                            diagram == null ? null : diagram.toDiagram(),
                            simulatorLink == null ? null : simulatorLink.toLink()));
        }
    }

    record CreateLessonRequest(
            @NotNull CourseLevel level, @Valid @NotNull LessonFields lesson) {}

    record UpdateLessonRequest(
            @Schema(description = "La version lue") @Min(1) int version,
            @Valid @NotNull LessonFields lesson) {}

    enum MoveDirection {
        UP,
        DOWN
    }

    record MoveRequest(@NotNull MoveDirection direction) {}

    record QuestionRequest(
            String prompt,
            List<String> choices,

            @Schema(description = "Rang de la bonne réponse dans choices, à partir de 0")
            int answerIndex,

            String explanation) {}

    record ExerciseRequest(
            String title,
            String instructions,
            @NotNull ExerciseCheck check,
            Map<String, BigDecimal> parameters,
            @Schema(types = {"string", "null"}) LessonAssetClass assetClass,
            LinkRequest simulatorLink) {

        ExerciseInput toInput() {
            return ContentCheck.accepted(
                    "EXERCISE_INVALID",
                    () -> new ExerciseInput(
                            title,
                            instructions,
                            check,
                            parameters,
                            assetClass,
                            simulatorLink == null ? null : simulatorLink.toLink()));
        }
    }

    private static List<String> stripped(List<String> values) {
        return values == null
                ? null
                : values.stream()
                        .map(value -> value == null ? null : value.strip())
                        .toList();
    }
}

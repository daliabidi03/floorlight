package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.learning.api.QuizContracts.LearningProgressResponse;
import tn.esprit.floorlight.learning.application.LearnerFollowUpQueries;
import tn.esprit.floorlight.learning.application.LearnerFollowUpQueries.Learner;
import tn.esprit.floorlight.learning.domain.ClassroomOverview;
import tn.esprit.floorlight.learning.domain.CourseLevel;

/**
 * Suivi des apprenants (ADR-027 D5) : permission {@code learner_progress:read} (formateur,
 * administrateur), vérifiée côté serveur. Pseudonymes seulement, jamais d'adresse e-mail.
 */
@RestController
@RequestMapping("/api/v1/learners")
@Tag(name = "Académie — suivi des apprenants")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('learner_progress:read')")
public class LearnerController {

    private final LearnerFollowUpQueries learners;

    public LearnerController(LearnerFollowUpQueries learners) {
        this.learners = learners;
    }

    record LearnerResponse(
            UUID userId,
            String displayName,
            boolean isDemo,
            int lessonsRead,

            @Schema(description = "Leçons dont le quiz a été réussi au moins une fois")
            int lessonQuizzesPassed,

            @Schema(description = "Parcours dont l'évaluation finale a été réussie")
            int evaluationsPassed,

            int exercisesPassed,

            @Schema(
                    types = {"string", "null"},
                    description = "Nul si l'élève n'a encore rien fait dans l'Académie")
            Instant lastActivityAt) {

        static LearnerResponse of(Learner learner) {
            return new LearnerResponse(
                    learner.id(),
                    learner.displayName(),
                    learner.isDemo(),
                    learner.summary().lessonsRead(),
                    learner.summary().lessonQuizzesPassed(),
                    learner.summary().evaluationsPassed(),
                    learner.summary().exercisesPassed(),
                    learner.summary().lastActivityAt());
        }
    }

    record LearnersResponse(List<LearnerResponse> learners) {}

    record CourseAverageResponse(
            CourseLevel level,
            String title,
            int lessonCount,

            @Schema(description = "Apprenants qui ont lu au moins une leçon du parcours")
            int startedCount,

            @Schema(
                    types = {"number", "null"},
                    description = "Part moyenne des leçons validées (quiz réussi), entre 0 et 1, parmi ceux qui ont"
                            + " commencé ; nulle si personne n'a commencé (F-EXT-18)")
            Double averagePassedShare) {}

    record StrugglingLearnerResponse(
            UUID userId,
            String displayName,

            @Schema(description = "Leçons dont le quiz a été tenté sans être réussi")
            int failedQuizCount,

            @Schema(types = {"string", "null"}) Instant lastActivityAt) {}

    record ClassroomOverviewResponse(
            int learnerCount,

            @Schema(description = "Apprenants actifs dans la fenêtre de activeWindowDays jours")
            int activeLearnerCount,

            int activeWindowDays,

            @Schema(description = "En difficulté : au moins ce nombre de quiz tentés sans réussite")
            int strugglingFailedQuizzes,

            List<CourseAverageResponse> courses,
            List<StrugglingLearnerResponse> struggling) {

        static ClassroomOverviewResponse of(ClassroomOverview overview) {
            return new ClassroomOverviewResponse(
                    overview.learnerCount(),
                    overview.activeLearnerCount(),
                    ClassroomOverview.ACTIVE_WINDOW_DAYS,
                    ClassroomOverview.STRUGGLING_FAILED_QUIZZES,
                    overview.courses().stream()
                            .map(course -> new CourseAverageResponse(
                                    course.level(),
                                    course.title(),
                                    course.lessonCount(),
                                    course.startedCount(),
                                    course.averagePassedShare()))
                            .toList(),
                    overview.struggling().stream()
                            .map(learner -> new StrugglingLearnerResponse(
                                    learner.id(),
                                    learner.displayName(),
                                    learner.failedQuizCount(),
                                    learner.lastActivityAt()))
                            .toList());
        }
    }

    @GetMapping
    @Operation(
            operationId = "listLearners",
            summary = "Les élèves et le résumé de leur apprentissage, les plus récemment actifs d'abord")
    public LearnersResponse list(
            @Parameter(description = "Inclure les clients de démonstration et les comptes d'essai (EXT-242)")
                    @RequestParam(defaultValue = "false")
                    boolean includeTrialAccounts) {
        return new LearnersResponse(learners.learners(includeTrialAccounts).stream()
                .map(LearnerResponse::of)
                .toList());
    }

    @GetMapping("/overview")
    @Operation(
            operationId = "getClassroomOverview",
            summary = "La classe en un coup d'œil : apprenants actifs, progression moyenne par parcours, "
                    + "apprenants en difficulté (EXT-126)")
    public ClassroomOverviewResponse overview(
            @Parameter(description = "Inclure les clients de démonstration et les comptes d'essai (EXT-242)")
                    @RequestParam(defaultValue = "false")
                    boolean includeTrialAccounts) {
        return ClassroomOverviewResponse.of(learners.overview(includeTrialAccounts));
    }

    @GetMapping("/{userId}/learning-progress")
    @Operation(
            operationId = "getLearnerProgress",
            summary = "La progression d'un élève : parcours, scores, compétences, activité")
    public LearningProgressResponse progress(@PathVariable UUID userId) {
        return LearningProgressResponse.of(learners.progressOf(userId));
    }
}

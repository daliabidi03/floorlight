package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.Operation;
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
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.learning.api.QuizContracts.LearningProgressResponse;
import tn.esprit.floorlight.learning.application.LearnerFollowUpQueries;
import tn.esprit.floorlight.learning.application.LearnerFollowUpQueries.Learner;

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

    @GetMapping
    @Operation(
            operationId = "listLearners",
            summary = "Les élèves et le résumé de leur apprentissage, les plus récemment actifs d'abord")
    public LearnersResponse list() {
        return new LearnersResponse(
                learners.learners().stream().map(LearnerResponse::of).toList());
    }

    @GetMapping("/{userId}/learning-progress")
    @Operation(
            operationId = "getLearnerProgress",
            summary = "La progression d'un élève : parcours, scores, compétences, activité")
    public LearningProgressResponse progress(@PathVariable UUID userId) {
        return LearningProgressResponse.of(learners.progressOf(userId));
    }
}

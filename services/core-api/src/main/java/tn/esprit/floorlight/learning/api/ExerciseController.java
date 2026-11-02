package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.learning.api.AcademyContracts.SimulatorLinkResponse;
import tn.esprit.floorlight.learning.application.ExerciseService;
import tn.esprit.floorlight.learning.application.ExerciseService.ExerciseView;
import tn.esprit.floorlight.learning.domain.ExerciseAttempt;

/**
 * Exercices pratiques (FOR-03, ADR-023 D11) : la consigne, à réaliser dans le simulateur, puis la
 * correction automatique sur l'état réel du compte, avec son explication.
 */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Académie")
@PreAuthorize("hasAuthority('academy:learn')")
public class ExerciseController {

    private final ExerciseService exercises;

    public ExerciseController(ExerciseService exercises) {
        this.exercises = exercises;
    }

    record ExerciseCheckResponse(String exerciseCode, boolean isPassed, String explanation, Instant checkedAt) {

        static ExerciseCheckResponse of(ExerciseAttempt attempt) {
            return new ExerciseCheckResponse(
                    attempt.exerciseCode(), attempt.isPassed(), attempt.explanation(), attempt.checkedAt());
        }
    }

    record ExerciseResponse(
            String code,
            String title,
            String instructions,
            SimulatorLinkResponse simulatorLink,

            @Schema(description = "Réussi au moins une fois")
            boolean isPassed,

            @Schema(
                    types = {"object", "null"},
                    description = "Dernière vérification, ou null")
            ExerciseCheckResponse lastCheck) {

        static ExerciseResponse of(ExerciseView view) {
            return new ExerciseResponse(
                    view.exercise().code(),
                    view.exercise().title(),
                    view.exercise().instructions(),
                    new SimulatorLinkResponse(
                            view.exercise().simulatorLink().label(),
                            view.exercise().simulatorLink().path()),
                    view.isPassed(),
                    view.lastAttempt().map(ExerciseCheckResponse::of).orElse(null));
        }
    }

    private static UUID learnerOf(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }

    @GetMapping("/lessons/{slug}/exercises")
    @Operation(operationId = "listLessonExercises", summary = "Les exercices pratiques d'une leçon, et où j'en suis")
    public List<ExerciseResponse> listLessonExercises(@AuthenticationPrincipal Jwt jwt, @PathVariable String slug) {
        return exercises.exercisesOf(learnerOf(jwt), slug).stream()
                .map(ExerciseResponse::of)
                .toList();
    }

    @PostMapping("/exercises/{code}/checks")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            operationId = "checkExercise",
            summary = "Corrige un exercice sur l'état du compte, avec son explication")
    public ExerciseCheckResponse checkExercise(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return ExerciseCheckResponse.of(exercises.check(learnerOf(jwt), code));
    }
}

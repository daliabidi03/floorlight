package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.learning.api.QuizContracts.AnswersRequest;
import tn.esprit.floorlight.learning.api.QuizContracts.EvaluationResponse;
import tn.esprit.floorlight.learning.api.QuizContracts.LearningProgressResponse;
import tn.esprit.floorlight.learning.api.QuizContracts.LessonQuizResponse;
import tn.esprit.floorlight.learning.api.QuizContracts.QuizResultResponse;
import tn.esprit.floorlight.learning.application.LearningProgressQueries;
import tn.esprit.floorlight.learning.application.QuizService;
import tn.esprit.floorlight.learning.domain.CourseLevel;

/**
 * Quiz des leçons, évaluations de fin de parcours (FOR-08) et progression (FOR-07), corrigés par le
 * serveur ; chaque élève ne voit que ses propres résultats.
 */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Académie")
@PreAuthorize("hasAuthority('academy:learn')")
public class QuizController {

    private final QuizService quizzes;
    private final LearningProgressQueries progress;

    public QuizController(QuizService quizzes, LearningProgressQueries progress) {
        this.quizzes = quizzes;
        this.progress = progress;
    }

    private static UUID learnerOf(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }

    @GetMapping("/lessons/{slug}/quiz")
    @Operation(operationId = "getLessonQuiz", summary = "Le quiz d'une leçon, sans les bonnes réponses")
    public LessonQuizResponse getLessonQuiz(@PathVariable String slug) {
        return LessonQuizResponse.of(slug, quizzes.lessonQuiz(slug));
    }

    @PostMapping("/lessons/{slug}/quiz/attempts")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            operationId = "submitLessonQuiz",
            summary = "Corrige le quiz d'une leçon : score, bonnes réponses, explications")
    public QuizResultResponse submitLessonQuiz(
            @AuthenticationPrincipal Jwt jwt, @PathVariable String slug, @Valid @RequestBody AnswersRequest request) {
        return QuizResultResponse.of(quizzes.submitLessonQuiz(learnerOf(jwt), slug, request.answers()));
    }

    @PostMapping("/lessons/{slug}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(operationId = "markLessonRead", summary = "Note la première lecture d'une leçon (progression)")
    public void markLessonRead(@AuthenticationPrincipal Jwt jwt, @PathVariable String slug) {
        quizzes.markRead(learnerOf(jwt), slug);
    }

    @PostMapping("/courses/{level}/evaluations")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(operationId = "startEvaluation", summary = "Tire au sort l'évaluation finale d'un parcours")
    public EvaluationResponse startEvaluation(@AuthenticationPrincipal Jwt jwt, @PathVariable CourseLevel level) {
        return EvaluationResponse.of(quizzes.startEvaluation(learnerOf(jwt), level));
    }

    @PostMapping("/evaluations/{attemptId}/answers")
    @Operation(operationId = "submitEvaluation", summary = "Corrige une évaluation finale, une seule fois")
    public QuizResultResponse submitEvaluation(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID attemptId,
            @Valid @RequestBody AnswersRequest request) {
        return QuizResultResponse.of(quizzes.submitEvaluation(learnerOf(jwt), attemptId, request.answers()));
    }

    @GetMapping("/me/learning-progress")
    @Operation(
            operationId = "getLearningProgress",
            summary = "Ma progression : parcours, scores, compétences, activité")
    public LearningProgressResponse getLearningProgress(@AuthenticationPrincipal Jwt jwt) {
        return LearningProgressResponse.of(progress.progress(learnerOf(jwt)));
    }
}

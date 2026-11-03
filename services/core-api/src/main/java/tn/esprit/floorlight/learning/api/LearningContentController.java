package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.learning.api.LearningContentContracts.CatalogueResponse;
import tn.esprit.floorlight.learning.api.LearningContentContracts.CourseRequest;
import tn.esprit.floorlight.learning.api.LearningContentContracts.CourseTextResponse;
import tn.esprit.floorlight.learning.api.LearningContentContracts.CreateLessonRequest;
import tn.esprit.floorlight.learning.api.LearningContentContracts.ExerciseRequest;
import tn.esprit.floorlight.learning.api.LearningContentContracts.LessonDetailResponse;
import tn.esprit.floorlight.learning.api.LearningContentContracts.LessonEntriesResponse;
import tn.esprit.floorlight.learning.api.LearningContentContracts.MoveDirection;
import tn.esprit.floorlight.learning.api.LearningContentContracts.MoveRequest;
import tn.esprit.floorlight.learning.api.LearningContentContracts.QuestionRequest;
import tn.esprit.floorlight.learning.api.LearningContentContracts.UpdateLessonRequest;
import tn.esprit.floorlight.learning.application.ContentAudit.ContentAuthor;
import tn.esprit.floorlight.learning.application.ExerciseContentService;
import tn.esprit.floorlight.learning.application.LessonContentService;
import tn.esprit.floorlight.learning.application.QuizContentService;
import tn.esprit.floorlight.learning.domain.CourseLevel;

/**
 * Éditeur des contenus pédagogiques (ADM-03, ADR-027) : permission {@code learning_content:manage}
 * (formateur, administrateur), vérifiée côté serveur. Chaque écriture est inscrite au journal
 * d'audit.
 */
@RestController
@RequestMapping("/api/v1/admin/learning-content")
@Tag(name = "Administration — contenus pédagogiques")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('learning_content:manage')")
public class LearningContentController {

    private final LessonContentService lessons;
    private final QuizContentService quizzes;
    private final ExerciseContentService exercises;

    public LearningContentController(
            LessonContentService lessons, QuizContentService quizzes, ExerciseContentService exercises) {
        this.lessons = lessons;
        this.quizzes = quizzes;
        this.exercises = exercises;
    }

    @GetMapping("/catalogue")
    @Operation(
            operationId = "getLearningContentCatalogue",
            summary = "Parcours, schémas et leurs valeurs de départ, vérifications d'exercice, écrans du simulateur")
    public CatalogueResponse catalogue() {
        return CatalogueResponse.of(lessons.courses());
    }

    @PutMapping("/courses/{level}")
    @Operation(operationId = "updateCourse", summary = "Modifier le titre et le résumé d'un parcours")
    public CourseTextResponse updateCourse(
            @PathVariable CourseLevel level, @RequestBody CourseRequest request, @AuthenticationPrincipal Jwt jwt) {
        return CourseTextResponse.of(lessons.updateCourse(authorOf(jwt), level, request.title(), request.summary()));
    }

    @GetMapping("/lessons")
    @Operation(
            operationId = "listLessonContents",
            summary = "Toutes les leçons, brouillons et archivées comprises, par parcours puis par rang")
    public LessonEntriesResponse listLessons() {
        return LessonEntriesResponse.of(lessons.lessons());
    }

    @GetMapping("/lessons/{slug}")
    @Operation(operationId = "getLessonContent", summary = "Une leçon, ses questions et ses exercices")
    public LessonDetailResponse lesson(@PathVariable String slug) {
        return LessonDetailResponse.of(lessons.lesson(slug));
    }

    @PostMapping("/lessons")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(operationId = "createLessonContent", summary = "Écrire une leçon, en brouillon")
    public LessonDetailResponse create(
            @Valid @RequestBody CreateLessonRequest request, @AuthenticationPrincipal Jwt jwt) {
        return LessonDetailResponse.of(
                lessons.create(authorOf(jwt), request.level(), request.lesson().toInput()));
    }

    @PutMapping("/lessons/{slug}")
    @Operation(operationId = "updateLessonContent", summary = "Modifier une leçon (refus 409 si elle a changé)")
    public LessonDetailResponse update(
            @PathVariable String slug,
            @Valid @RequestBody UpdateLessonRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return LessonDetailResponse.of(lessons.update(
                authorOf(jwt), slug, request.version(), request.lesson().toInput()));
    }

    @PostMapping("/lessons/{slug}/publish")
    @Operation(
            operationId = "publishLessonContent",
            summary = "Publier un brouillon ou rétablir une leçon archivée (quiz d'au moins 5 questions)")
    public LessonDetailResponse publish(@PathVariable String slug, @AuthenticationPrincipal Jwt jwt) {
        return LessonDetailResponse.of(lessons.publish(authorOf(jwt), slug));
    }

    @PostMapping("/lessons/{slug}/archive")
    @Operation(
            operationId = "archiveLessonContent",
            summary = "Archiver une leçon : retirée des élèves, historique gardé")
    public LessonDetailResponse archive(@PathVariable String slug, @AuthenticationPrincipal Jwt jwt) {
        return LessonDetailResponse.of(lessons.archive(authorOf(jwt), slug));
    }

    @PostMapping("/lessons/{slug}/move")
    @Operation(operationId = "moveLessonContent", summary = "Monter ou descendre une leçon d'un rang dans son parcours")
    public LessonEntriesResponse move(
            @PathVariable String slug, @Valid @RequestBody MoveRequest request, @AuthenticationPrincipal Jwt jwt) {
        return LessonEntriesResponse.of(lessons.move(authorOf(jwt), slug, request.direction() == MoveDirection.UP));
    }

    @PostMapping("/lessons/{slug}/questions")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(operationId = "addQuizQuestion", summary = "Ajouter une question au quiz d'une leçon")
    public LessonDetailResponse addQuestion(
            @PathVariable String slug, @RequestBody QuestionRequest request, @AuthenticationPrincipal Jwt jwt) {
        return LessonDetailResponse.of(quizzes.add(
                authorOf(jwt),
                slug,
                request.prompt(),
                request.choices(),
                request.answerIndex(),
                request.explanation()));
    }

    @PutMapping("/lessons/{slug}/questions/{position}")
    @Operation(
            operationId = "replaceQuizQuestion",
            summary = "Modifier une question : l'ancienne est retirée, la nouvelle ajoutée (historique gardé)")
    public LessonDetailResponse replaceQuestion(
            @PathVariable String slug,
            @PathVariable int position,
            @RequestBody QuestionRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return LessonDetailResponse.of(quizzes.replace(
                authorOf(jwt),
                slug,
                position,
                request.prompt(),
                request.choices(),
                request.answerIndex(),
                request.explanation()));
    }

    @PostMapping("/lessons/{slug}/questions/{position}/archive")
    @Operation(operationId = "archiveQuizQuestion", summary = "Retirer une question (une leçon publiée en garde 5)")
    public LessonDetailResponse archiveQuestion(
            @PathVariable String slug, @PathVariable int position, @AuthenticationPrincipal Jwt jwt) {
        return LessonDetailResponse.of(quizzes.archive(authorOf(jwt), slug, position));
    }

    @PostMapping("/lessons/{slug}/exercises")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(operationId = "createExerciseContent", summary = "Ajouter un exercice à une leçon")
    public LessonDetailResponse createExercise(
            @PathVariable String slug, @Valid @RequestBody ExerciseRequest request, @AuthenticationPrincipal Jwt jwt) {
        return LessonDetailResponse.of(exercises.create(authorOf(jwt), slug, request.toInput()));
    }

    @PutMapping("/exercises/{code}")
    @Operation(
            operationId = "updateExerciseContent",
            summary = "Modifier un exercice (pour les vérifications suivantes)")
    public LessonDetailResponse updateExercise(
            @PathVariable String code, @Valid @RequestBody ExerciseRequest request, @AuthenticationPrincipal Jwt jwt) {
        return LessonDetailResponse.of(exercises.update(authorOf(jwt), code, request.toInput()));
    }

    @PostMapping("/exercises/{code}/archive")
    @Operation(operationId = "archiveExerciseContent", summary = "Archiver un exercice : retiré de sa leçon")
    public LessonDetailResponse archiveExercise(@PathVariable String code, @AuthenticationPrincipal Jwt jwt) {
        return LessonDetailResponse.of(exercises.archive(authorOf(jwt), code));
    }

    @PostMapping("/exercises/{code}/restore")
    @Operation(operationId = "restoreExerciseContent", summary = "Rétablir un exercice archivé")
    public LessonDetailResponse restoreExercise(@PathVariable String code, @AuthenticationPrincipal Jwt jwt) {
        return LessonDetailResponse.of(exercises.restore(authorOf(jwt), code));
    }

    private static ContentAuthor authorOf(Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        return new ContentAuthor(UUID.fromString(jwt.getSubject()), roles == null ? Set.of() : Set.copyOf(roles));
    }
}

package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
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
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.learning.application.ContentAudit.ContentAuthor;
import tn.esprit.floorlight.learning.application.HomeworkService;
import tn.esprit.floorlight.learning.application.HomeworkService.HomeworkLesson;
import tn.esprit.floorlight.learning.application.HomeworkService.HomeworkView;
import tn.esprit.floorlight.learning.application.HomeworkService.LearnerGrade;
import tn.esprit.floorlight.learning.domain.Homework;
import tn.esprit.floorlight.learning.domain.HomeworkGrade;

/**
 * Devoirs corrigés seuls (EXT-244, ADR-112) : les lire avec sa note ({@code academy:learn}) ; les
 * donner et les archiver ({@code learning_content:manage}) ; lire les notes de la classe
 * ({@code learner_progress:read}).
 */
@RestController
@RequestMapping("/api/v1/homework")
@Tag(name = "Académie — devoirs")
@SecurityRequirement(name = "bearerAuth")
public class HomeworkController {

    private final HomeworkService homework;

    public HomeworkController(HomeworkService homework) {
        this.homework = homework;
    }

    record HomeworkRequest(
            @NotBlank @Size(max = Homework.MAX_TITLE_LENGTH) String title,

            @NotNull @Size(max = Homework.MAX_INSTRUCTIONS_LENGTH)
            String instructions,

            @Schema(description = "Une à dix leçons publiées") @NotEmpty @Size(max = Homework.MAX_LESSONS)
            List<@NotBlank String> lessonSlugs,

            @NotNull Instant dueAt) {}

    record HomeworkLessonResponse(
            String slug,
            String title,

            @Schema(
                    types = {"integer", "null"},
                    description = "Bonnes réponses du meilleur quiz rendu à temps ; nul s'il n'y en a pas")
            Integer bestScore,

            @Schema(types = {"integer", "null"}) Integer questionCount,
            boolean isPassed) {

        static HomeworkLessonResponse of(HomeworkLesson lesson) {
            return new HomeworkLessonResponse(
                    lesson.slug(),
                    lesson.title(),
                    lesson.best() == null ? null : lesson.best().score(),
                    lesson.best() == null ? null : lesson.best().questionCount(),
                    lesson.best() != null && lesson.best().isPassed());
        }
    }

    record HomeworkGradeResponse(
            @Schema(description = "Quiz rendus à temps") int submittedCount,
            int passedCount,

            @Schema(
                    types = {"string", "null"},
                    description = "Note sur 20 (F-EXT-19) ; nulle tant que rien n'est rendu",
                    example = "15.0")
            String gradeOutOf20) {

        static HomeworkGradeResponse of(HomeworkGrade grade) {
            return new HomeworkGradeResponse(
                    grade.submittedCount(),
                    grade.passedCount(),
                    grade.gradeOutOf20() == null ? null : grade.gradeOutOf20().toPlainString());
        }
    }

    record HomeworkResponse(
            UUID id,
            String title,
            String instructions,
            Instant dueAt,
            List<HomeworkLessonResponse> lessons,
            HomeworkGradeResponse myGrade) {

        static HomeworkResponse of(HomeworkView view) {
            return new HomeworkResponse(
                    view.homework().id(),
                    view.homework().title(),
                    view.homework().instructions(),
                    view.homework().dueAt(),
                    view.lessons().stream().map(HomeworkLessonResponse::of).toList(),
                    HomeworkGradeResponse.of(view.grade()));
        }
    }

    record HomeworkListResponse(List<HomeworkResponse> homework) {}

    record HomeworkResultResponse(UUID userId, String displayName, HomeworkGradeResponse grade) {

        static HomeworkResultResponse of(LearnerGrade result) {
            return new HomeworkResultResponse(
                    result.learner().id(), result.learner().displayName(), HomeworkGradeResponse.of(result.grade()));
        }
    }

    record HomeworkResultsResponse(List<HomeworkResultResponse> results) {}

    @GetMapping
    @PreAuthorize("hasAnyAuthority('academy:learn', 'learning_content:manage')")
    @Operation(operationId = "listHomework", summary = "Les devoirs, avec ma note calculée sur mes quiz")
    public HomeworkListResponse list(@AuthenticationPrincipal Jwt jwt) {
        return new HomeworkListResponse(homework.homeworkOf(UUID.fromString(jwt.getSubject())).stream()
                .map(HomeworkResponse::of)
                .toList());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('learning_content:manage')")
    @Operation(operationId = "giveHomework", summary = "Donner un devoir : des leçons et une date de rendu")
    public HomeworkResponse give(@Valid @RequestBody HomeworkRequest request, @AuthenticationPrincipal Jwt jwt) {
        return HomeworkResponse.of(homework.give(
                authorOf(jwt), request.title(), request.instructions(), request.lessonSlugs(), request.dueAt()));
    }

    @PostMapping("/{homeworkId}/archive")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('learning_content:manage')")
    @Operation(operationId = "archiveHomework", summary = "Archiver un devoir : les élèves ne le voient plus")
    public void archive(@PathVariable UUID homeworkId, @AuthenticationPrincipal Jwt jwt) {
        homework.archive(authorOf(jwt), homeworkId);
    }

    @GetMapping("/{homeworkId}/results")
    @PreAuthorize("hasAuthority('learner_progress:read')")
    @Operation(operationId = "getHomeworkResults", summary = "La note de chaque élève, corrigée automatiquement")
    public HomeworkResultsResponse results(
            @PathVariable UUID homeworkId,
            @Parameter(description = "Inclure les clients de démonstration et les comptes d'essai")
                    @RequestParam(defaultValue = "false")
                    boolean includeTrialAccounts) {
        return new HomeworkResultsResponse(homework.results(homeworkId, includeTrialAccounts).stream()
                .map(HomeworkResultResponse::of)
                .toList());
    }

    private static ContentAuthor authorOf(Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        return new ContentAuthor(UUID.fromString(jwt.getSubject()), roles == null ? Set.of() : Set.copyOf(roles));
    }
}

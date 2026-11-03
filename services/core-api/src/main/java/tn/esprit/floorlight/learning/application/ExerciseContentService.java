package tn.esprit.floorlight.learning.application;

import java.time.Clock;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.learning.application.ContentAudit.ContentAuthor;
import tn.esprit.floorlight.learning.application.LessonContentService.LessonDetail;
import tn.esprit.floorlight.learning.domain.Exercise;
import tn.esprit.floorlight.learning.domain.ExerciseInput;
import tn.esprit.floorlight.learning.domain.LearningContents;
import tn.esprit.floorlight.learning.domain.LearningContents.EditableExercise;
import tn.esprit.floorlight.learning.domain.Slugs;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Les exercices d'une leçon (ADM-03, ADR-027 D4) : une vérification du catalogue et ses seuils.
 * Une modification vaut pour les vérifications suivantes ; une vérification passée garde son
 * résultat et son explication.
 */
@Service
public class ExerciseContentService {

    private final LearningContents contents;
    private final LessonContentService lessons;
    private final ContentAudit audit;
    private final Clock clock;

    ExerciseContentService(LearningContents contents, LessonContentService lessons, ContentAudit audit, Clock clock) {
        this.contents = contents;
        this.lessons = lessons;
        this.audit = audit;
        this.clock = clock;
    }

    @Transactional
    public LessonDetail create(ContentAuthor author, String slug, ExerciseInput input) {
        lessons.existing(slug);
        String code = Slugs.fromTitle(input.title(), contents.exerciseCodes());
        Exercise exercise = input.toExercise(code, slug);
        contents.insertExercise(exercise, contents.nextExercisePosition(slug));
        audit.record(
                author,
                AuditAction.EXERCISE_CREATED,
                ContentAudit.EXERCISE_TARGET,
                code,
                Map.of("lesson", slug, "check", exercise.check().name()));
        return lessons.lesson(slug);
    }

    @Transactional
    public LessonDetail update(ContentAuthor author, String code, ExerciseInput input) {
        EditableExercise current = existing(code);
        Exercise exercise = input.toExercise(code, current.exercise().lessonSlug());
        contents.updateExercise(exercise);
        audit.record(
                author,
                AuditAction.EXERCISE_UPDATED,
                ContentAudit.EXERCISE_TARGET,
                code,
                Map.of(
                        "lesson",
                        exercise.lessonSlug(),
                        "check",
                        exercise.check().name()));
        return lessons.lesson(exercise.lessonSlug());
    }

    @Transactional
    public LessonDetail archive(ContentAuthor author, String code) {
        EditableExercise current = existing(code);
        if (!current.isActive()) {
            throw new BusinessException(Kind.CONFLICT, "EXERCISE_ALREADY_ARCHIVED", "Cet exercice est déjà archivé.");
        }
        contents.setExerciseArchivedAt(code, clock.instant());
        audit.record(
                author,
                AuditAction.EXERCISE_ARCHIVED,
                ContentAudit.EXERCISE_TARGET,
                code,
                Map.of("lesson", current.exercise().lessonSlug()));
        return lessons.lesson(current.exercise().lessonSlug());
    }

    @Transactional
    public LessonDetail restore(ContentAuthor author, String code) {
        EditableExercise current = existing(code);
        if (current.isActive()) {
            throw new BusinessException(Kind.CONFLICT, "EXERCISE_ACTIVE", "Cet exercice est déjà proposé aux élèves.");
        }
        contents.setExerciseArchivedAt(code, null);
        audit.record(
                author,
                AuditAction.EXERCISE_RESTORED,
                ContentAudit.EXERCISE_TARGET,
                code,
                Map.of("lesson", current.exercise().lessonSlug()));
        return lessons.lesson(current.exercise().lessonSlug());
    }

    private EditableExercise existing(String code) {
        return contents.findExercise(code)
                .orElseThrow(() ->
                        new BusinessException(Kind.NOT_FOUND, "EXERCISE_NOT_FOUND", "Cet exercice n'existe pas."));
    }
}

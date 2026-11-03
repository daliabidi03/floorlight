package tn.esprit.floorlight.learning.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.learning.application.ContentAudit.ContentAuthor;
import tn.esprit.floorlight.learning.domain.ContentCheck;
import tn.esprit.floorlight.learning.domain.CourseLevel;
import tn.esprit.floorlight.learning.domain.GlossaryTerm;
import tn.esprit.floorlight.learning.domain.GlossaryTerms;
import tn.esprit.floorlight.learning.domain.LearningContents;
import tn.esprit.floorlight.learning.domain.LearningContents.CourseText;
import tn.esprit.floorlight.learning.domain.LearningContents.EditableExercise;
import tn.esprit.floorlight.learning.domain.LearningContents.EditableLesson;
import tn.esprit.floorlight.learning.domain.LearningContents.EditableQuestion;
import tn.esprit.floorlight.learning.domain.LearningContents.LessonEntry;
import tn.esprit.floorlight.learning.domain.Lesson;
import tn.esprit.floorlight.learning.domain.LessonInput;
import tn.esprit.floorlight.learning.domain.LessonLifecycle;
import tn.esprit.floorlight.learning.domain.LessonStatus;
import tn.esprit.floorlight.learning.domain.Slugs;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Les parcours et les leçons gérés par le formateur (ADM-03, ADR-027 D1, D2, D6) : création en
 * brouillon, modification versionnée, publication, archivage, ordre ; chaque geste audité.
 */
@Service
public class LessonContentService {

    private final LearningContents contents;
    private final GlossaryTerms glossary;
    private final ContentAudit audit;
    private final Clock clock;

    LessonContentService(LearningContents contents, GlossaryTerms glossary, ContentAudit audit, Clock clock) {
        this.contents = contents;
        this.glossary = glossary;
        this.audit = audit;
        this.clock = clock;
    }

    /** Une leçon telle que le formateur l'édite : son contenu, ses questions et ses exercices. */
    public record LessonDetail(
            EditableLesson lesson, List<EditableQuestion> questions, List<EditableExercise> exercises) {}

    @Transactional(readOnly = true)
    public List<CourseText> courses() {
        return contents.courses();
    }

    @Transactional
    public CourseText updateCourse(ContentAuthor author, CourseLevel level, String title, String summary) {
        CourseText course = ContentCheck.accepted("COURSE_INVALID", () -> new CourseText(level, title, summary));
        if (!contents.updateCourse(course, clock.instant())) {
            throw new BusinessException(Kind.NOT_FOUND, "COURSE_NOT_FOUND", "Ce parcours n'existe pas.");
        }
        audit.record(
                author,
                AuditAction.COURSE_UPDATED,
                ContentAudit.COURSE_TARGET,
                level.name(),
                Map.of("title", course.title()));
        return course;
    }

    @Transactional(readOnly = true)
    public List<LessonEntry> lessons() {
        return contents.lessons();
    }

    @Transactional(readOnly = true)
    public LessonDetail lesson(String slug) {
        EditableLesson lesson = existing(slug);
        return new LessonDetail(lesson, contents.questions(slug), contents.exercises(slug));
    }

    @Transactional
    public LessonDetail create(ContentAuthor author, CourseLevel level, LessonInput input) {
        String slug = Slugs.fromTitle(input.title(), contents.lessonSlugs());
        Lesson lesson = input.toLesson(slug, null);
        requireKnownGlossaryCodes(lesson);
        Instant now = clock.instant();
        contents.insertLesson(level, contents.nextPosition(level), lesson, now);
        audit.record(
                author,
                AuditAction.LESSON_CREATED,
                ContentAudit.LESSON_TARGET,
                slug,
                Map.of("title", lesson.title(), "course", level.name(), "version", "1"));
        return lesson(slug);
    }

    @Transactional
    public LessonDetail update(ContentAuthor author, String slug, int version, LessonInput input) {
        EditableLesson current = existing(slug);
        // Une fiche de classe d'actifs (FOR-02) le reste : sa classe ne se change pas
        Lesson lesson = input.toLesson(slug, current.placed().lesson().assetClass());
        requireKnownGlossaryCodes(lesson);
        if (!contents.updateLesson(lesson, version, clock.instant())) {
            throw new BusinessException(
                    Kind.CONFLICT,
                    "LESSON_CHANGED",
                    "Cette leçon a été modifiée entre-temps (version " + current.version()
                            + ") : rechargez-la avant d'enregistrer.");
        }
        audit.record(
                author,
                AuditAction.LESSON_UPDATED,
                ContentAudit.LESSON_TARGET,
                slug,
                Map.of("title", lesson.title(), "version", String.valueOf(version + 1)));
        return lesson(slug);
    }

    /** Publier un brouillon, ou rétablir une leçon archivée. */
    @Transactional
    public LessonDetail publish(ContentAuthor author, String slug) {
        EditableLesson current = existing(slug);
        long activeQuestions = contents.questions(slug).stream()
                .filter(EditableQuestion::isActive)
                .count();
        LessonStatus next = LessonLifecycle.publish(current.status(), (int) activeQuestions);
        contents.setStatus(slug, next, clock.instant());
        audit.record(
                author,
                AuditAction.LESSON_PUBLISHED,
                ContentAudit.LESSON_TARGET,
                slug,
                Map.of("from", current.status().name()));
        return lesson(slug);
    }

    @Transactional
    public LessonDetail archive(ContentAuthor author, String slug) {
        EditableLesson current = existing(slug);
        long publishedInCourse = contents.lessons().stream()
                .filter(entry -> entry.level() == current.placed().level())
                .filter(entry -> entry.status() == LessonStatus.PUBLISHED)
                .count();
        LessonStatus next = LessonLifecycle.archive(current.status(), (int) publishedInCourse);
        contents.setStatus(slug, next, clock.instant());
        audit.record(
                author,
                AuditAction.LESSON_ARCHIVED,
                ContentAudit.LESSON_TARGET,
                slug,
                Map.of("from", current.status().name()));
        return lesson(slug);
    }

    /** « Monter » ou « Descendre » d'un rang dans son parcours. */
    @Transactional
    public List<LessonEntry> move(ContentAuthor author, String slug, boolean isUp) {
        existing(slug);
        String neighbour = contents.neighbour(slug, isUp)
                .orElseThrow(() -> new BusinessException(
                        Kind.INVALID_REQUEST,
                        "LESSON_AT_EDGE",
                        isUp ? "Cette leçon est déjà la première du parcours." : "Cette leçon est déjà la dernière."));
        contents.swapPositions(slug, neighbour, clock.instant());
        audit.record(
                author,
                AuditAction.LESSON_MOVED,
                ContentAudit.LESSON_TARGET,
                slug,
                Map.of("direction", isUp ? "UP" : "DOWN", "swappedWith", neighbour));
        return contents.lessons();
    }

    EditableLesson existing(String slug) {
        return contents.findLesson(slug)
                .orElseThrow(
                        () -> new BusinessException(Kind.NOT_FOUND, "LESSON_NOT_FOUND", "Cette leçon n'existe pas."));
    }

    /** Chaque mot cité doit exister dans le glossaire central (EXT-08) : sa bulle en dépend. */
    private void requireKnownGlossaryCodes(Lesson lesson) {
        Set<String> known = glossary.findAll().stream().map(GlossaryTerm::code).collect(Collectors.toSet());
        List<String> unknown = lesson.glossaryCodes().stream()
                .filter(code -> !known.contains(code))
                .toList();
        if (!unknown.isEmpty()) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST,
                    "GLOSSARY_CODE_UNKNOWN",
                    "Mots absents du glossaire : " + String.join(", ", unknown) + ".");
        }
    }
}

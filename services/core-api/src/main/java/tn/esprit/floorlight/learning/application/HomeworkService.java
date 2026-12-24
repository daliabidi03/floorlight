package tn.esprit.floorlight.learning.application;

import java.time.Clock;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.learning.application.ContentAudit.ContentAuthor;
import tn.esprit.floorlight.learning.application.LearnerFollowUpQueries.Learner;
import tn.esprit.floorlight.learning.domain.Academy;
import tn.esprit.floorlight.learning.domain.Homework;
import tn.esprit.floorlight.learning.domain.HomeworkGrade;
import tn.esprit.floorlight.learning.domain.HomeworkGrade.BestQuiz;
import tn.esprit.floorlight.learning.domain.Homeworks;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Devoirs (EXT-244, ADR-112) : le formateur choisit des leçons et une date ; chaque élève voit sa
 * note se faire avec ses quiz, le formateur voit celles de la classe.
 */
@Service
public class HomeworkService {

    private static final String TARGET = "HOMEWORK";

    private final Homeworks homeworks;
    private final Academy academy;
    private final LearnerFollowUpQueries learners;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    HomeworkService(
            Homeworks homeworks,
            Academy academy,
            LearnerFollowUpQueries learners,
            ApplicationEventPublisher events,
            Clock clock) {
        this.homeworks = homeworks;
        this.academy = academy;
        this.learners = learners;
        this.events = events;
        this.clock = clock;
    }

    /** Une leçon du devoir ; {@code best} : le meilleur quiz de l'élève, nul s'il n'en a pas rendu. */
    public record HomeworkLesson(String slug, String title, BestQuiz best) {}

    public record HomeworkView(Homework homework, List<HomeworkLesson> lessons, HomeworkGrade grade) {}

    public record LearnerGrade(Learner learner, HomeworkGrade grade) {}

    /** Les devoirs, avec la note de cette personne. */
    @Transactional(readOnly = true)
    public List<HomeworkView> homeworkOf(UUID userId) {
        Map<String, String> titles = lessonTitles();
        return homeworks.findAll().stream()
                .map(homework -> viewOf(
                        homework, titles, homeworks.bestQuizzesOf(homework).getOrDefault(userId, Map.of())))
                .toList();
    }

    @Transactional
    public HomeworkView give(
            ContentAuthor author, String title, String instructions, List<String> lessonSlugs, Instant dueAt) {
        Homework homework =
                new Homework(UUID.randomUUID(), title, instructions, lessonSlugs, dueAt, author.id(), clock.instant());
        Map<String, String> titles = lessonTitles();
        if (!titles.keySet().containsAll(homework.lessonSlugs())) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST, "HOMEWORK_LESSON_UNKNOWN", "Choisissez des leçons publiées.");
        }
        homeworks.add(homework);
        audit(author, AuditAction.HOMEWORK_CREATED, homework);
        return viewOf(homework, titles, Map.of());
    }

    @Transactional
    public void archive(ContentAuthor author, UUID homeworkId) {
        Homework homework = find(homeworkId);
        homeworks.archive(homeworkId, clock.instant());
        audit(author, AuditAction.HOMEWORK_ARCHIVED, homework);
    }

    /** La note de chaque élève, corrigée au moment de la lecture. */
    @Transactional(readOnly = true)
    public List<LearnerGrade> results(UUID homeworkId, boolean includeTrialAccounts) {
        Homework homework = find(homeworkId);
        Map<UUID, Map<String, BestQuiz>> quizzes = homeworks.bestQuizzesOf(homework);
        return learners.learners(includeTrialAccounts).stream()
                .map(learner -> new LearnerGrade(
                        learner,
                        HomeworkGrade.of(homework.lessonSlugs(), quizzes.getOrDefault(learner.id(), Map.of()))))
                .toList();
    }

    private Homework find(UUID homeworkId) {
        return homeworks
                .findById(homeworkId)
                .orElseThrow(() ->
                        new BusinessException(Kind.NOT_FOUND, "HOMEWORK_NOT_FOUND", "Ce devoir n'existe pas ou plus."));
    }

    private static HomeworkView viewOf(Homework homework, Map<String, String> titles, Map<String, BestQuiz> best) {
        return new HomeworkView(
                homework,
                homework.lessonSlugs().stream()
                        .map(slug -> new HomeworkLesson(slug, titles.getOrDefault(slug, slug), best.get(slug)))
                        .toList(),
                HomeworkGrade.of(homework.lessonSlugs(), best));
    }

    private Map<String, String> lessonTitles() {
        Map<String, String> titles = new HashMap<>();
        academy.outlines()
                .forEach(course -> course.lessons().forEach(lesson -> titles.put(lesson.slug(), lesson.title())));
        return titles;
    }

    private void audit(ContentAuthor author, AuditAction action, Homework homework) {
        events.publishEvent(new AuditableAction(
                author.id(),
                author.roles(),
                action,
                TARGET,
                homework.id().toString(),
                Map.of("title", homework.title(), "dueAt", homework.dueAt().toString())));
    }
}

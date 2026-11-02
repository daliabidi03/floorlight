package tn.esprit.floorlight.learning.domain;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * La progression d'un élève (FOR-07) : par parcours (leçons lues, leçons validées par leur quiz,
 * évaluation finale), ses meilleurs scores, les compétences acquises (celles des leçons validées)
 * et son historique d'activité, le plus récent d'abord.
 */
public record LearningProgress(List<CourseProgress> courses, List<AcquiredSkill> skills, List<ActivityEntry> activity) {

    /** Taille de l'historique montré : les dernières actions. */
    public static final int ACTIVITY_LIMIT = 30;

    public record LessonState(LessonOutline lesson, Instant readAt, Integer bestScore, boolean isPassed) {}

    public record EvaluationState(int bestScore, int questionCount, boolean isPassed) {}

    public record CourseProgress(CourseOutline course, List<LessonState> lessons, EvaluationState evaluation) {

        public long readCount() {
            return lessons.stream().filter(lesson -> lesson.readAt() != null).count();
        }

        public long passedCount() {
            return lessons.stream().filter(LessonState::isPassed).count();
        }
    }

    public record AcquiredSkill(String skill, LessonOutline lesson, Instant acquiredAt) {}

    public record ActivityEntry(
            ActivityKind kind,
            LessonOutline lesson,
            CourseOutline course,
            Integer score,
            Integer questionCount,
            Boolean isPassed,
            Instant at) {}

    public static LearningProgress of(
            List<CourseOutline> courses,
            Map<String, List<String>> skillsByLesson,
            Map<String, Instant> reads,
            List<QuizAttempt> submittedAttempts) {
        Map<String, LessonOutline> lessons = new HashMap<>();
        courses.forEach(course -> course.lessons().forEach(lesson -> lessons.put(lesson.slug(), lesson)));
        List<CourseProgress> progress = courses.stream()
                .map(course -> courseProgress(course, reads, submittedAttempts))
                .toList();
        return new LearningProgress(
                progress,
                skills(lessons, skillsByLesson, submittedAttempts),
                activity(courses, lessons, reads, submittedAttempts));
    }

    private static CourseProgress courseProgress(
            CourseOutline course, Map<String, Instant> reads, List<QuizAttempt> attempts) {
        List<LessonState> states = course.lessons().stream()
                .map(lesson -> {
                    List<QuizAttempt> quizzes = attempts.stream()
                            .filter(attempt -> lesson.slug().equals(attempt.lessonSlug()))
                            .toList();
                    Integer best = quizzes.stream()
                            .map(QuizAttempt::score)
                            .max(Integer::compare)
                            .orElse(null);
                    boolean isPassed = quizzes.stream().anyMatch(QuizAttempt::isPassed);
                    return new LessonState(lesson, reads.get(lesson.slug()), best, isPassed);
                })
                .toList();
        List<QuizAttempt> evaluations = attempts.stream()
                .filter(attempt -> attempt.courseLevel() == course.level())
                .toList();
        EvaluationState evaluation = evaluations.stream()
                .max(Comparator.comparing(QuizAttempt::score))
                .map(best -> new EvaluationState(
                        best.score(),
                        best.questions().size(),
                        evaluations.stream().anyMatch(QuizAttempt::isPassed)))
                .orElse(null);
        return new CourseProgress(course, states, evaluation);
    }

    /** Une compétence est acquise à la première réussite du quiz de sa leçon. */
    private static List<AcquiredSkill> skills(
            Map<String, LessonOutline> lessons, Map<String, List<String>> skillsByLesson, List<QuizAttempt> attempts) {
        Map<String, Instant> firstPass = new HashMap<>();
        attempts.stream()
                .filter(attempt -> attempt.kind() == QuizKind.LESSON && attempt.isPassed())
                .forEach(attempt -> firstPass.merge(
                        attempt.lessonSlug(),
                        attempt.submittedAt(),
                        (first, other) -> first.isBefore(other) ? first : other));
        List<AcquiredSkill> skills = new ArrayList<>();
        firstPass.forEach((slug, at) -> skillsByLesson
                .getOrDefault(slug, List.of())
                .forEach(skill -> skills.add(new AcquiredSkill(skill, lessons.get(slug), at))));
        skills.sort(Comparator.comparing(AcquiredSkill::acquiredAt).reversed());
        return skills;
    }

    private static List<ActivityEntry> activity(
            List<CourseOutline> courses,
            Map<String, LessonOutline> lessons,
            Map<String, Instant> reads,
            List<QuizAttempt> attempts) {
        List<ActivityEntry> entries = new ArrayList<>();
        reads.forEach((slug, at) -> {
            if (lessons.containsKey(slug)) {
                entries.add(new ActivityEntry(ActivityKind.LESSON_READ, lessons.get(slug), null, null, null, null, at));
            }
        });
        for (QuizAttempt attempt : attempts) {
            boolean isLesson = attempt.kind() == QuizKind.LESSON;
            CourseOutline course = courses.stream()
                    .filter(outline -> outline.level() == attempt.courseLevel())
                    .findFirst()
                    .orElse(null);
            entries.add(new ActivityEntry(
                    isLesson ? ActivityKind.LESSON_QUIZ : ActivityKind.EVALUATION,
                    isLesson ? lessons.get(attempt.lessonSlug()) : null,
                    isLesson ? null : course,
                    attempt.score(),
                    attempt.questions().size(),
                    attempt.isPassed(),
                    attempt.submittedAt()));
        }
        return entries.stream()
                .filter(entry -> entry.lesson() != null || entry.course() != null)
                .filter(entry -> Objects.nonNull(entry.at()))
                .sorted(Comparator.comparing(ActivityEntry::at).reversed())
                .limit(ACTIVITY_LIMIT)
                .toList();
    }
}

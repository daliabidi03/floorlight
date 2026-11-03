package tn.esprit.floorlight.learning.domain;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * La progression d'un élève (FOR-07) : par parcours (leçons lues, leçons validées par leur quiz,
 * évaluation finale), ses meilleurs scores, les compétences acquises (celles des leçons validées)
 * et son historique d'activité, le plus récent d'abord.
 */
public record LearningProgress(List<CourseProgress> courses, List<AcquiredSkill> skills, List<ActivityEntry> activity) {

    /** Taille de l'historique montré : les dernières actions. */
    public static final int ACTIVITY_LIMIT = 30;

    /**
     * @param bestScore meilleur score au quiz de la leçon, nul s'il n'a pas été passé
     * @param questionCount nombre de questions de la tentative de ce meilleur score : un quiz modifié
     *     par le formateur peut en avoir plus de 5 (ADR-027 D3)
     */
    public record LessonState(
            LessonOutline lesson, Instant readAt, Integer bestScore, Integer questionCount, boolean isPassed) {}

    public record EvaluationState(int bestScore, int questionCount, boolean isPassed) {}

    public record CourseProgress(
            CourseOutline course,
            List<LessonState> lessons,
            EvaluationState evaluation,
            long exerciseCount,
            long exercisesPassed) {

        public long readCount() {
            return lessons.stream().filter(lesson -> lesson.readAt() != null).count();
        }

        public long passedCount() {
            return lessons.stream().filter(LessonState::isPassed).count();
        }
    }

    public record AcquiredSkill(String skill, LessonOutline lesson, Instant acquiredAt) {}

    /** {@code exerciseTitle} : le titre de l'exercice réussi, pour une entrée {@code EXERCISE}. */
    public record ActivityEntry(
            ActivityKind kind,
            LessonOutline lesson,
            CourseOutline course,
            String exerciseTitle,
            Integer score,
            Integer questionCount,
            Boolean isPassed,
            Instant at) {}

    public static LearningProgress of(
            List<CourseOutline> courses,
            Map<String, List<String>> skillsByLesson,
            Map<String, Instant> reads,
            List<QuizAttempt> submittedAttempts,
            List<Exercise> exercises,
            List<ExerciseAttempt> exerciseAttempts) {
        Map<String, LessonOutline> lessons = new HashMap<>();
        courses.forEach(course -> course.lessons().forEach(lesson -> lessons.put(lesson.slug(), lesson)));
        Set<String> passedExercises = exerciseAttempts.stream()
                .filter(ExerciseAttempt::isPassed)
                .map(ExerciseAttempt::exerciseCode)
                .collect(Collectors.toSet());
        List<CourseProgress> progress = courses.stream()
                .map(course -> courseProgress(course, reads, submittedAttempts, exercises, passedExercises))
                .toList();
        List<ActivityEntry> activity = new ArrayList<>(activity(courses, lessons, reads, submittedAttempts));
        activity.addAll(exerciseActivity(lessons, exercises, exerciseAttempts));
        return new LearningProgress(
                progress,
                skills(lessons, skillsByLesson, submittedAttempts),
                activity.stream()
                        .sorted(Comparator.comparing(ActivityEntry::at).reversed())
                        .limit(ACTIVITY_LIMIT)
                        .toList());
    }

    private static CourseProgress courseProgress(
            CourseOutline course,
            Map<String, Instant> reads,
            List<QuizAttempt> attempts,
            List<Exercise> exercises,
            Set<String> passedExercises) {
        List<LessonState> states = course.lessons().stream()
                .map(lesson -> {
                    List<QuizAttempt> quizzes = attempts.stream()
                            .filter(attempt -> lesson.slug().equals(attempt.lessonSlug()))
                            .toList();
                    QuizAttempt best = quizzes.stream()
                            .max(Comparator.comparing(QuizAttempt::score))
                            .orElse(null);
                    boolean isPassed = quizzes.stream().anyMatch(QuizAttempt::isPassed);
                    return new LessonState(
                            lesson,
                            reads.get(lesson.slug()),
                            best == null ? null : best.score(),
                            best == null ? null : best.questions().size(),
                            isPassed);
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
        Set<String> courseLessons =
                course.lessons().stream().map(LessonOutline::slug).collect(Collectors.toSet());
        List<Exercise> courseExercises = exercises.stream()
                .filter(exercise -> courseLessons.contains(exercise.lessonSlug()))
                .toList();
        long passed = courseExercises.stream()
                .filter(exercise -> passedExercises.contains(exercise.code()))
                .count();
        return new CourseProgress(course, states, evaluation, courseExercises.size(), passed);
    }

    /** Les exercices réussis : la première réussite de chacun (une vérification ratée n'est pas une action). */
    private static List<ActivityEntry> exerciseActivity(
            Map<String, LessonOutline> lessons, List<Exercise> exercises, List<ExerciseAttempt> attempts) {
        Map<String, Exercise> byCode =
                exercises.stream().collect(Collectors.toMap(Exercise::code, exercise -> exercise));
        Map<String, Instant> firstSuccess = new HashMap<>();
        attempts.stream()
                .filter(ExerciseAttempt::isPassed)
                .forEach(attempt -> firstSuccess.merge(
                        attempt.exerciseCode(),
                        attempt.checkedAt(),
                        (first, other) -> first.isBefore(other) ? first : other));
        List<ActivityEntry> entries = new ArrayList<>();
        firstSuccess.forEach((code, at) -> {
            Exercise exercise = byCode.get(code);
            if (exercise != null && lessons.containsKey(exercise.lessonSlug())) {
                entries.add(new ActivityEntry(
                        ActivityKind.EXERCISE,
                        lessons.get(exercise.lessonSlug()),
                        null,
                        exercise.title(),
                        null,
                        null,
                        true,
                        at));
            }
        });
        return entries;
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
                entries.add(new ActivityEntry(
                        ActivityKind.LESSON_READ, lessons.get(slug), null, null, null, null, null, at));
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
                    null,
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

package tn.esprit.floorlight.learning.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;

/**
 * La note d'un élève à un devoir (F-EXT-19) : sur 20, la moyenne de ses meilleurs quiz rendus avant
 * la date ; une leçon non passée compte zéro.
 *
 * @param gradeOutOf20 nulle tant qu'aucun quiz n'est rendu
 */
public record HomeworkGrade(int submittedCount, int passedCount, BigDecimal gradeOutOf20) {

    public static final HomeworkGrade NOT_STARTED = new HomeworkGrade(0, 0, null);

    private static final BigDecimal SCALE = new BigDecimal("20");

    /** Le meilleur essai d'un élève au quiz d'une leçon, avant la date de rendu. */
    public record BestQuiz(int score, int questionCount, boolean isPassed) {}

    public static HomeworkGrade of(List<String> lessonSlugs, Map<String, BestQuiz> bestByLesson) {
        List<BestQuiz> submitted = lessonSlugs.stream()
                .filter(bestByLesson::containsKey)
                .map(bestByLesson::get)
                .toList();
        if (submitted.isEmpty()) {
            return NOT_STARTED;
        }
        BigDecimal total = submitted.stream()
                .map(quiz -> SCALE.multiply(BigDecimal.valueOf(quiz.score()))
                        .divide(BigDecimal.valueOf(quiz.questionCount()), 8, RoundingMode.HALF_UP))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return new HomeworkGrade(
                submitted.size(),
                (int) submitted.stream().filter(BestQuiz::isPassed).count(),
                total.divide(BigDecimal.valueOf(lessonSlugs.size()), 1, RoundingMode.HALF_UP));
    }
}

package tn.esprit.floorlight.learning.domain;

/**
 * Les seuils de réussite (FOR-08, ADR-023 D8) : une leçon est validée à 80 % de bonnes réponses
 * (4 sur 5) ; un parcours, à 70 % de son évaluation finale de 10 questions.
 */
public final class QuizRules {

    public static final double LESSON_PASS_RATIO = 0.8;
    public static final double EVALUATION_PASS_RATIO = 0.7;
    public static final int EVALUATION_QUESTION_COUNT = 10;

    private QuizRules() {}

    /** Le nombre de bonnes réponses à atteindre, arrondi au-dessus : 4 sur 5, 7 sur 10. */
    public static int requiredScore(QuizKind kind, int questionCount) {
        double ratio = kind == QuizKind.LESSON ? LESSON_PASS_RATIO : EVALUATION_PASS_RATIO;
        return (int) Math.ceil(questionCount * ratio - 1e-9);
    }
}

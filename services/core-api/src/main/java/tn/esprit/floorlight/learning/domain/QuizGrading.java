package tn.esprit.floorlight.learning.domain;

import java.util.ArrayList;
import java.util.List;

/**
 * La correction d'un quiz (FOR-08), faite par le serveur : les bonnes réponses ne quittent jamais
 * la base avant que l'élève ait répondu. Une réponse par question, dans l'ordre des questions.
 */
public record QuizGrading(QuizKind kind, List<GradedAnswer> answers) {

    public QuizGrading {
        answers = List.copyOf(answers);
    }

    /**
     * Corrige les réponses choisies ; refuse une réponse manquante, en trop, ou hors de la liste de
     * sa question.
     */
    public static QuizGrading grade(QuizKind kind, List<StoredQuestion> questions, List<Integer> chosen) {
        if (chosen == null || chosen.size() != questions.size()) {
            throw new IllegalArgumentException(
                    "Une réponse par question est attendue : " + questions.size() + " questions.");
        }
        List<GradedAnswer> graded = new ArrayList<>();
        for (int index = 0; index < questions.size(); index++) {
            StoredQuestion question = questions.get(index);
            Integer choice = chosen.get(index);
            if (choice == null
                    || choice < 0
                    || choice >= question.question().choices().size()) {
                throw new IllegalArgumentException("Réponse hors de la liste à la question " + (index + 1) + ".");
            }
            graded.add(new GradedAnswer(question, choice));
        }
        return new QuizGrading(kind, graded);
    }

    public int score() {
        return (int) answers.stream().filter(GradedAnswer::isCorrect).count();
    }

    public int questionCount() {
        return answers.size();
    }

    public int requiredScore() {
        return QuizRules.requiredScore(kind, answers.size());
    }

    public boolean isPassed() {
        return score() >= requiredScore();
    }
}

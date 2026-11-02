package tn.esprit.floorlight.learning.domain;

/** Une réponse corrigée : ce qui a été choisi, la bonne réponse, et son explication. */
public record GradedAnswer(StoredQuestion question, int chosenIndex) {

    public boolean isCorrect() {
        return chosenIndex == question.question().answerIndex();
    }
}

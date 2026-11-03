package tn.esprit.floorlight.learning.domain;

import java.util.List;

/**
 * Une question de quiz (FOR-08) : un énoncé, de 3 à 5 réponses, la bonne, et l'explication de la
 * bonne réponse, montrée après la réponse.
 */
public record QuizQuestion(String prompt, List<String> choices, int answerIndex, String explanation) {

    private static final int MIN_CHOICES = 3;
    private static final int MAX_CHOICES = 5;

    public QuizQuestion {
        if (prompt == null || prompt.isBlank()) {
            throw new IllegalArgumentException("Question sans énoncé");
        }
        if (choices == null || choices.size() < MIN_CHOICES || choices.size() > MAX_CHOICES) {
            throw new IllegalArgumentException("« " + prompt + " » : de 3 à 5 réponses attendues");
        }
        if (choices.stream().anyMatch(choice -> choice == null || choice.isBlank())) {
            throw new IllegalArgumentException("« " + prompt + " » : réponse vide");
        }
        choices = List.copyOf(choices);
        if (choices.stream().distinct().count() != choices.size()) {
            throw new IllegalArgumentException("« " + prompt + " » : deux réponses identiques");
        }
        if (answerIndex < 0 || answerIndex >= choices.size()) {
            throw new IllegalArgumentException("« " + prompt + " » : bonne réponse hors de la liste");
        }
        if (explanation == null || explanation.isBlank()) {
            throw new IllegalArgumentException("« " + prompt + " » : explication manquante");
        }
    }
}

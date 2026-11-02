package tn.esprit.floorlight.learning.domain;

/** La correction d'un exercice (FOR-03) : réussi ou non, et pourquoi, en français simple. */
public record ExerciseResult(boolean isPassed, String explanation) {}

package tn.esprit.floorlight.learning.domain;

/** Une question de quiz, désignée par sa leçon et son rang dans le quiz de la leçon (à partir de 1). */
public record QuestionRef(String lessonSlug, int position) {}

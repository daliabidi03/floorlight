package tn.esprit.floorlight.learning.domain;

/** Une question de quiz telle qu'en base : sa référence et son contenu (réponse comprise). */
public record StoredQuestion(QuestionRef ref, QuizQuestion question) {}

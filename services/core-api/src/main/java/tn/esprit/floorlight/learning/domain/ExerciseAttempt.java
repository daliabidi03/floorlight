package tn.esprit.floorlight.learning.domain;

import java.time.Instant;
import java.util.UUID;

/** Une vérification d'exercice : son résultat et son explication, à cet instant. */
public record ExerciseAttempt(
        UUID id, UUID userId, String exerciseCode, boolean isPassed, String explanation, Instant checkedAt) {}

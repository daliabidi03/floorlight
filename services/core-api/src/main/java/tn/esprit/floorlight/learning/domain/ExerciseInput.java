package tn.esprit.floorlight.learning.domain;

import java.math.BigDecimal;
import java.util.Map;

/**
 * Ce qu'un formateur écrit pour un exercice (ADR-027 D4) : une vérification du catalogue, ses
 * seuils, sa consigne et son lien ; l'identifiant est tiré du titre à la création.
 */
public record ExerciseInput(
        String title,
        String instructions,
        ExerciseCheck check,
        Map<String, BigDecimal> parameters,
        LessonAssetClass assetClass,
        SimulatorLink simulatorLink) {

    /** L'exercice vérifié par {@link Exercise} : un refus dit ce qui manque. */
    public Exercise toExercise(String code, String lessonSlug) {
        return ContentCheck.accepted(
                "EXERCISE_INVALID",
                () -> new Exercise(
                        code,
                        lessonSlug,
                        title == null ? null : title.strip(),
                        instructions == null ? null : instructions.strip(),
                        check,
                        parameters,
                        assetClass,
                        simulatorLink));
    }
}

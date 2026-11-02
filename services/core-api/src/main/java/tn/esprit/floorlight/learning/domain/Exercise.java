package tn.esprit.floorlight.learning.domain;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Un exercice pratique (FOR-03) : une consigne à réaliser dans le simulateur, rattachée à une leçon,
 * et ce qui sera vérifié. Le lien mène à l'écran où le faire.
 */
public record Exercise(
        String code,
        String lessonSlug,
        String title,
        String instructions,
        ExerciseCheck check,
        Map<String, BigDecimal> parameters,
        LessonAssetClass assetClass,
        SimulatorLink simulatorLink) {

    private static final Pattern CODE = Pattern.compile("^[a-z0-9]+(-[a-z0-9]+)*$");
    private static final int MAX_TITLE_LENGTH = 90;
    private static final int MAX_INSTRUCTIONS_LENGTH = 400;

    public Exercise {
        if (code == null || !CODE.matcher(code).matches()) {
            throw new IllegalArgumentException("Identifiant d'exercice invalide : " + code);
        }
        if (lessonSlug == null || lessonSlug.isBlank()) {
            throw new IllegalArgumentException(code + " : leçon manquante");
        }
        if (title == null || title.isBlank() || title.length() > MAX_TITLE_LENGTH) {
            throw new IllegalArgumentException(code + " : titre de 1 à " + MAX_TITLE_LENGTH + " caractères");
        }
        if (instructions == null || instructions.isBlank() || instructions.length() > MAX_INSTRUCTIONS_LENGTH) {
            throw new IllegalArgumentException(code + " : consigne de 1 à " + MAX_INSTRUCTIONS_LENGTH + " caractères");
        }
        if (check == null || simulatorLink == null) {
            throw new IllegalArgumentException(code + " : vérification et lien vers le simulateur attendus");
        }
        parameters = parameters == null ? Map.of() : Map.copyOf(parameters);
        List<String> missing = missingParameters(check, parameters);
        if (!missing.isEmpty()) {
            throw new IllegalArgumentException(code + " : seuils manquants " + missing);
        }
        if (check.needsAssetClass() != (assetClass != null)) {
            throw new IllegalArgumentException(code + " : classe d'actifs attendue pour " + check + " seulement");
        }
    }

    private static List<String> missingParameters(ExerciseCheck check, Map<String, BigDecimal> parameters) {
        return check.parameterNames().stream()
                .filter(name -> !parameters.containsKey(name))
                .toList();
    }

    public BigDecimal parameter(String name) {
        return parameters.get(name);
    }
}

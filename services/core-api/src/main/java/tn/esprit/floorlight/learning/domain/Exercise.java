package tn.esprit.floorlight.learning.domain;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Set;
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
    private static final BigDecimal MAX_PERCENT = BigDecimal.valueOf(90);
    private static final BigDecimal MAX_RATIO = BigDecimal.TEN;
    /** Actions, obligations, matières premières, devises. */
    private static final BigDecimal ASSET_CLASS_COUNT = BigDecimal.valueOf(4);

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
        requireSensibleThresholds(code, check, parameters);
    }

    /**
     * Des seuils qu'un élève peut atteindre (ADR-027 D4) : positifs, un pourcentage d'au plus 90,
     * un rapport d'au plus 10, un nombre de classes d'actifs de 1 à 4, le minimum sous le maximum.
     */
    private static void requireSensibleThresholds(
            String code, ExerciseCheck check, Map<String, BigDecimal> parameters) {
        if (!parameters.keySet().equals(Set.copyOf(check.parameterNames()))) {
            throw new IllegalArgumentException(code + " : seuils attendus " + check.parameterNames());
        }
        parameters.forEach((name, value) -> {
            boolean isSensible = value.signum() > 0
                    && (!name.endsWith("Percent") || value.compareTo(MAX_PERCENT) <= 0)
                    && (!name.equals("minRatio") || value.compareTo(MAX_RATIO) <= 0)
                    && (!name.equals("count")
                            || (value.stripTrailingZeros().scale() <= 0 && value.compareTo(ASSET_CLASS_COUNT) <= 0));
            if (!isSensible) {
                throw new IllegalArgumentException(code + " : seuil « " + name + " » hors des bornes (" + value + ")");
            }
        });
        BigDecimal min = parameters.get("minPercent");
        BigDecimal max = parameters.get("maxPercent");
        if (min != null && max != null && min.compareTo(max) >= 0) {
            throw new IllegalArgumentException(code + " : le minimum doit rester sous le maximum");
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

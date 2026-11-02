package tn.esprit.floorlight.learning.domain;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/**
 * Le schéma interactif d'une leçon (ADR-023 D4) : son type, sa variante (call ou put, sens d'un
 * ordre, paire de devises), la devise des montants, une légende et les valeurs de départ des
 * curseurs. Une série de cours d'illustration (moyennes mobiles) est synthétique.
 */
public record LessonDiagram(
        DiagramType type,
        String variant,
        String currency,
        String caption,
        Map<String, BigDecimal> parameters,
        List<BigDecimal> series) {

    private static final String CURRENCY_PAIR = "[A-Z]{3}/[A-Z]{3}";
    private static final String CURRENCY_CODE = "[A-Z]{3}";

    public LessonDiagram {
        if (type == null) {
            throw new IllegalArgumentException("Schéma sans type");
        }
        if (caption == null || caption.isBlank()) {
            throw new IllegalArgumentException(type + " : légende manquante");
        }
        parameters = parameters == null ? Map.of() : Map.copyOf(parameters);
        series = series == null ? List.of() : List.copyOf(series);
        List<String> missing = missingParameters(type, parameters);
        if (!missing.isEmpty()) {
            throw new IllegalArgumentException(type + " : valeurs de départ manquantes " + missing);
        }
        if (!isVariantAllowed(type, variant)) {
            throw new IllegalArgumentException(type + " : variante inconnue « " + variant + " »");
        }
        if (currency != null && !currency.matches(CURRENCY_CODE)) {
            throw new IllegalArgumentException(type + " : devise inconnue « " + currency + " »");
        }
        if (type == DiagramType.MOVING_AVERAGE
                && series.size() < parameters.get("longPeriod").intValue()) {
            throw new IllegalArgumentException("Moyennes mobiles : série plus courte que la période longue");
        }
    }

    private static List<String> missingParameters(DiagramType type, Map<String, BigDecimal> parameters) {
        return type.parameterNames().stream()
                .filter(name -> !parameters.containsKey(name))
                .toList();
    }

    private static boolean isVariantAllowed(DiagramType type, String variant) {
        if (type == DiagramType.FX_CONVERSION) {
            return variant != null && variant.matches(CURRENCY_PAIR);
        }
        if (type.variants().isEmpty()) {
            return variant == null;
        }
        return type.variants().contains(variant);
    }
}

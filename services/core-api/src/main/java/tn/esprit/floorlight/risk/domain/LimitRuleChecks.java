package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.function.Predicate;

/**
 * Règles de limites bien formées (RSK-03) : seuil, cible, pas de doublon ; pour une même cible, un
 * seuil d'avertissement et un seuil de blocage au plus, l'avertissement plus bas (ADR-012 D21).
 */
public final class LimitRuleChecks {

    public static final int MAX_RULES = 50;
    /** Une limite s'écrit en part de la valeur, à 4 décimales au plus : 0,0001 = 0,01 %. */
    static final int THRESHOLD_SCALE = 4;

    static final Set<String> ASSET_CLASSES = Set.of("EQUITY", "BOND", "COMMODITY", "FOREX");
    /** Les 11 secteurs GICS du catalogue (market-engine, ADR-016 D3). */
    static final Set<String> SECTORS = Set.of(
            "ENERGY",
            "MATERIALS",
            "INDUSTRIALS",
            "CONSUMER_DISCRETIONARY",
            "CONSUMER_STAPLES",
            "HEALTH_CARE",
            "FINANCIALS",
            "INFORMATION_TECHNOLOGY",
            "COMMUNICATION_SERVICES",
            "UTILITIES",
            "REAL_ESTATE");
    /** Les zones géographiques du catalogue (market-engine, ADR-090). */
    static final Set<String> ZONES =
            Set.of("NORTH_AMERICA", "LATIN_AMERICA", "EUROPE", "ASIA_PACIFIC", "AFRICA_MIDDLE_EAST", "GLOBAL");

    private static final String CURRENCY_CODE = "[A-Z]{3}";

    private LimitRuleChecks() {}

    /** Problème d'un code stable et d'une phrase en français. */
    public record LimitProblem(String code, String detail) {}

    /**
     * Le premier problème trouvé, ou rien.
     *
     * @param isTradable dit si un symbole est un instrument négociable du catalogue
     */
    public static Optional<LimitProblem> problemOf(
            List<LimitRule> rules, String referenceCurrency, Predicate<String> isTradable) {
        if (rules.size() > MAX_RULES) {
            return Optional.of(new LimitProblem("TOO_MANY_LIMITS", "Un portefeuille compte au plus 50 limites."));
        }
        Set<String> seen = new HashSet<>();
        for (LimitRule rule : rules) {
            BigDecimal threshold = rule.threshold();
            if (threshold.signum() <= 0
                    || threshold.compareTo(BigDecimal.ONE) > 0
                    || threshold.stripTrailingZeros().scale() > THRESHOLD_SCALE) {
                return Optional.of(new LimitProblem(
                        "LIMIT_THRESHOLD_INVALID",
                        "Une limite va de 0,01 % à 100 % de la valeur du portefeuille, au centième de point."));
            }
            Optional<String> targetProblem = targetProblem(rule, referenceCurrency, isTradable);
            if (targetProblem.isPresent()) {
                return Optional.of(new LimitProblem("LIMIT_TARGET_INVALID", targetProblem.get()));
            }
            if (!seen.add(rule.kind() + "|" + rule.target().orElse("") + "|" + rule.severity())) {
                return Optional.of(
                        new LimitProblem("LIMIT_DUPLICATE", "Un même seuil est donné deux fois : gardez-en un seul."));
            }
        }
        return invertedLevels(rules);
    }

    /** L'avertissement doit venir avant le blocage, sinon il ne préviendrait jamais. */
    private static Optional<LimitProblem> invertedLevels(List<LimitRule> rules) {
        for (LimitRule warning : rules) {
            if (warning.severity() != LimitSeverity.WARN) {
                continue;
            }
            boolean isInverted = rules.stream()
                    .anyMatch(blocking -> blocking.severity() == LimitSeverity.BLOCK
                            && blocking.kind() == warning.kind()
                            && blocking.target().equals(warning.target())
                            && blocking.threshold().compareTo(warning.threshold()) <= 0);
            if (isInverted) {
                return Optional.of(new LimitProblem(
                        "LIMIT_LEVELS_INVERTED",
                        "Le seuil d'avertissement doit être plus bas que le seuil de blocage de la même limite."));
            }
        }
        return Optional.empty();
    }

    private static Optional<String> targetProblem(
            LimitRule rule, String referenceCurrency, Predicate<String> isTradable) {
        if (rule.target().isEmpty()) {
            return Optional.empty();
        }
        String target = rule.target().get();
        return switch (rule.kind()) {
            case MAX_DAILY_VAR -> Optional.of("La limite de VaR porte sur tout le portefeuille, sans cible.");
            case MAX_POSITION_WEIGHT ->
                isTradable.test(target)
                        ? Optional.empty()
                        : Optional.of("Aucun instrument négociable ne porte le symbole " + target + ".");
            case MAX_ASSET_CLASS_WEIGHT ->
                ASSET_CLASSES.contains(target)
                        ? Optional.empty()
                        : Optional.of("Classe d'actifs inconnue : " + target + ".");
            case MAX_CURRENCY_WEIGHT ->
                target.matches(CURRENCY_CODE) && !target.equals(referenceCurrency)
                        ? Optional.empty()
                        : Optional.of("Une limite de devise vise une devise étrangère au portefeuille, en code ISO"
                                + " (EUR, USD…).");
            case MAX_SECTOR_WEIGHT ->
                SECTORS.contains(target) ? Optional.empty() : Optional.of("Secteur inconnu : " + target + ".");
            case MAX_ZONE_WEIGHT ->
                ZONES.contains(target) ? Optional.empty() : Optional.of("Zone géographique inconnue : " + target + ".");
        };
    }
}

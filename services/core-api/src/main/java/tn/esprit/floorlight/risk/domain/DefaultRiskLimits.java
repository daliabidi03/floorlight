package tn.esprit.floorlight.risk.domain;

import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

/**
 * Limites de la plateforme, appliquées tant que le portefeuille n'a pas sa propre règle générale
 * pour ce type (ADR-012 D14). Le plafond de concentration bloque l'ordre ; les autres préviennent.
 */
public final class DefaultRiskLimits {

    public static final List<LimitRule> RULES = List.of(
            LimitRule.general(RiskLimitKind.MAX_POSITION_WEIGHT, "0.40", LimitSeverity.BLOCK),
            LimitRule.general(RiskLimitKind.MAX_ASSET_CLASS_WEIGHT, "0.80", LimitSeverity.WARN),
            LimitRule.general(RiskLimitKind.MAX_CURRENCY_WEIGHT, "0.60", LimitSeverity.WARN),
            LimitRule.general(RiskLimitKind.MAX_DAILY_VAR, "0.03", LimitSeverity.WARN));

    private DefaultRiskLimits() {}

    /** Ordre d'affichage : par type, la règle générale d'abord, puis les cibles par nom. */
    static final Comparator<LimitRule> DISPLAY_ORDER = Comparator.comparing(LimitRule::kind)
            .thenComparing(rule -> rule.target().isPresent())
            .thenComparing(rule -> rule.target().orElse(""));

    /**
     * Règles du portefeuille, complétées par la règle de la plateforme pour chaque type sans règle
     * générale, dans l'ordre d'affichage.
     */
    public static List<LimitRule> completedWith(List<LimitRule> portfolioRules) {
        List<LimitRule> missing = RULES.stream()
                .filter(platform ->
                        portfolioRules.stream().noneMatch(rule -> rule.isGeneral() && rule.kind() == platform.kind()))
                .toList();
        return Stream.concat(portfolioRules.stream(), missing.stream())
                .sorted(DISPLAY_ORDER)
                .toList();
    }

    /** La règle qui s'applique : celle de la cible si elle existe, sinon la règle générale. */
    public static LimitRule ruleFor(List<LimitRule> rules, RiskLimitKind kind, String target) {
        return rules.stream()
                .filter(rule -> rule.kind() == kind
                        && rule.target().filter(target::equals).isPresent())
                .findFirst()
                .or(() -> rules.stream()
                        .filter(rule -> rule.kind() == kind && rule.isGeneral())
                        .findFirst())
                .orElseThrow(() -> new IllegalStateException("aucune règle générale pour " + kind));
    }
}

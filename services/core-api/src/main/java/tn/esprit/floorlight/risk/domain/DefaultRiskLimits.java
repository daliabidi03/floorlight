package tn.esprit.floorlight.risk.domain;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

/**
 * Limites de la plateforme, appliquées tant que le portefeuille n'a pas sa propre règle générale
 * pour ce type (ADR-012 D14, D21). La concentration a deux seuils : avertissement au-delà de 40 %,
 * blocage au-delà de 60 % ; les autres limites préviennent seulement.
 */
public final class DefaultRiskLimits {

    public static final List<LimitRule> RULES = List.of(
            LimitRule.general(RiskLimitKind.MAX_POSITION_WEIGHT, "0.40", LimitSeverity.WARN),
            LimitRule.general(RiskLimitKind.MAX_POSITION_WEIGHT, "0.60", LimitSeverity.BLOCK),
            LimitRule.general(RiskLimitKind.MAX_ASSET_CLASS_WEIGHT, "0.80", LimitSeverity.WARN),
            LimitRule.general(RiskLimitKind.MAX_CURRENCY_WEIGHT, "0.60", LimitSeverity.WARN),
            LimitRule.general(RiskLimitKind.MAX_DAILY_VAR, "0.03", LimitSeverity.WARN),
            // Règles de diversification (EXT-144, ADR-090) : un secteur au-delà de 40 %, une zone au-delà de
            // 70 % ; elles préviennent, une politique adoptée peut les durcir
            LimitRule.general(RiskLimitKind.MAX_SECTOR_WEIGHT, "0.40", LimitSeverity.WARN),
            LimitRule.general(RiskLimitKind.MAX_ZONE_WEIGHT, "0.70", LimitSeverity.WARN));

    private DefaultRiskLimits() {}

    /**
     * Ordre d'affichage : par type, la règle générale d'abord, puis les cibles par nom ; pour une même
     * cible, l'avertissement avant le blocage.
     */
    static final Comparator<LimitRule> DISPLAY_ORDER = Comparator.comparing(LimitRule::kind)
            .thenComparing(rule -> rule.target().isPresent())
            .thenComparing(rule -> rule.target().orElse(""))
            .thenComparing(rule -> rule.severity() == LimitSeverity.BLOCK);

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

    /**
     * Les seuils qui s'appliquent à une cible : ceux de la cible si elle en a, sinon ceux de la règle
     * générale. Une cible réglée remplace les deux seuils généraux, jamais un seul.
     */
    public static LimitLevels levelsFor(List<LimitRule> rules, RiskLimitKind kind, String target) {
        List<LimitRule> forTarget = rules.stream()
                .filter(rule -> rule.kind() == kind
                        && rule.target().filter(target::equals).isPresent())
                .toList();
        List<LimitRule> chosen = forTarget.isEmpty()
                ? rules.stream()
                        .filter(rule -> rule.kind() == kind && rule.isGeneral())
                        .toList()
                : forTarget;
        if (chosen.isEmpty()) {
            throw new IllegalStateException("aucune règle générale pour " + kind);
        }
        return new LimitLevels(
                kind, withSeverity(chosen, LimitSeverity.WARN), withSeverity(chosen, LimitSeverity.BLOCK));
    }

    private static Optional<LimitRule> withSeverity(List<LimitRule> rules, LimitSeverity severity) {
        return rules.stream().filter(rule -> rule.severity() == severity).findFirst();
    }
}

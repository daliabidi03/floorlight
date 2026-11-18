package tn.esprit.floorlight.structuring.domain;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.function.Predicate;

/**
 * Ce qu'un portefeuille modèle et une politique doivent respecter (EXT-145) : des parts qui somment à
 * 100 %, des instruments négociables, des seuils entre 0,01 % et 100 %. Chaque refus a un code stable
 * et une phrase.
 */
public final class StructuringRules {

    public static final int MIN_LINES = 2;
    public static final int MAX_LINES = 20;
    public static final int MAX_POLICY_RULES = 12;
    static final int SHARE_SCALE = 4;
    static final Set<String> POLICY_KINDS = Set.of(
            "MAX_POSITION_WEIGHT",
            "MAX_ASSET_CLASS_WEIGHT",
            "MAX_CURRENCY_WEIGHT",
            "MAX_SECTOR_WEIGHT",
            "MAX_ZONE_WEIGHT");
    static final Set<String> SEVERITIES = Set.of("WARN", "BLOCK");

    private StructuringRules() {}

    public record Problem(String code, String detail) {}

    public static Optional<Problem> modelProblem(List<ModelPortfolio.Line> lines, Predicate<String> isTradable) {
        if (lines.size() < MIN_LINES || lines.size() > MAX_LINES) {
            return Optional.of(new Problem("MODEL_LINE_COUNT", "Un portefeuille modèle compte de 2 à 20 instruments."));
        }
        Set<String> seen = new HashSet<>();
        BigDecimal total = BigDecimal.ZERO;
        for (ModelPortfolio.Line line : lines) {
            if (!seen.add(line.symbol())) {
                return Optional.of(new Problem("MODEL_LINE_DUPLICATE", line.symbol() + " est donné deux fois."));
            }
            if (!isTradable.test(line.symbol())) {
                return Optional.of(new Problem(
                        "MODEL_LINE_UNKNOWN",
                        "Aucun instrument négociable ne porte le symbole " + line.symbol() + "."));
            }
            if (line.weight().signum() <= 0
                    || line.weight().stripTrailingZeros().scale() > SHARE_SCALE) {
                return Optional.of(
                        new Problem("MODEL_WEIGHT_INVALID", "Une part va de 0,01 % à 100 %, au centième de point."));
            }
            total = total.add(line.weight());
        }
        if (total.compareTo(BigDecimal.ONE) != 0) {
            return Optional.of(new Problem("MODEL_WEIGHTS_NOT_WHOLE", "Les parts doivent faire 100 % ensemble."));
        }
        return Optional.empty();
    }

    public static Optional<Problem> policyProblem(List<DiversificationPolicy.Rule> rules) {
        if (rules.isEmpty() || rules.size() > MAX_POLICY_RULES) {
            return Optional.of(new Problem("POLICY_RULE_COUNT", "Une politique compte de 1 à 12 règles."));
        }
        Set<String> seen = new HashSet<>();
        for (DiversificationPolicy.Rule rule : rules) {
            if (!POLICY_KINDS.contains(rule.kind()) || !SEVERITIES.contains(rule.severity())) {
                return Optional.of(new Problem("POLICY_RULE_INVALID", "Règle inconnue : " + rule.kind() + "."));
            }
            if (rule.threshold().signum() <= 0
                    || rule.threshold().compareTo(BigDecimal.ONE) > 0
                    || rule.threshold().stripTrailingZeros().scale() > SHARE_SCALE) {
                return Optional.of(new Problem(
                        "POLICY_THRESHOLD_INVALID", "Un seuil va de 0,01 % à 100 %, au centième de point."));
            }
            if (!seen.add(rule.kind() + "|" + rule.target().orElse("") + "|" + rule.severity())) {
                return Optional.of(
                        new Problem("POLICY_RULE_DUPLICATE", "Un même seuil est donné deux fois : gardez-en un seul."));
            }
        }
        return Optional.empty();
    }
}

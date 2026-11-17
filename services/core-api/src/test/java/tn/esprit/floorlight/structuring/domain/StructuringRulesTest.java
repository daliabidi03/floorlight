package tn.esprit.floorlight.structuring.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.structuring.domain.DiversificationPolicy.Rule;
import tn.esprit.floorlight.structuring.domain.ModelPortfolio.Line;

/** Les règles d'un portefeuille modèle et d'une politique (EXT-145) : un code par refus. */
class StructuringRulesTest {

    private static final Set<String> TRADABLE = Set.of("AAPL", "AIR", "MSFT");

    private static Optional<String> modelCode(List<Line> lines) {
        return StructuringRules.modelProblem(lines, TRADABLE::contains).map(StructuringRules.Problem::code);
    }

    private static Line line(String symbol, String weight) {
        return new Line(symbol, new BigDecimal(weight));
    }

    private static Rule rule(String kind, String threshold) {
        return new Rule(kind, Optional.empty(), new BigDecimal(threshold), "WARN");
    }

    @Test
    void aModelWhoseWeightsMakeOneWholeIsAccepted() {
        assertThat(modelCode(List.of(line("AAPL", "0.6"), line("AIR", "0.25"), line("MSFT", "0.15"))))
                .isEmpty();
    }

    @Test
    void eachBrokenModelRuleHasItsCode() {
        assertThat(modelCode(List.of(line("AAPL", "1")))).contains("MODEL_LINE_COUNT");
        assertThat(modelCode(List.of(line("AAPL", "0.5"), line("AAPL", "0.5")))).contains("MODEL_LINE_DUPLICATE");
        assertThat(modelCode(List.of(line("AAPL", "0.5"), line("SPX", "0.5")))).contains("MODEL_LINE_UNKNOWN");
        assertThat(modelCode(List.of(line("AAPL", "1"), line("AIR", "0")))).contains("MODEL_WEIGHT_INVALID");
        assertThat(modelCode(List.of(line("AAPL", "0.50001"), line("AIR", "0.49999"))))
                .contains("MODEL_WEIGHT_INVALID");
        // 60 % + 30 % = 90 % : il manque 10 points
        assertThat(modelCode(List.of(line("AAPL", "0.6"), line("AIR", "0.3")))).contains("MODEL_WEIGHTS_NOT_WHOLE");
    }

    @Test
    void aPolicyNeedsKnownRulesValidThresholdsAndNoDuplicate() {
        assertThat(StructuringRules.policyProblem(List.of(rule("MAX_SECTOR_WEIGHT", "0.3"))))
                .isEmpty();
        assertThat(StructuringRules.policyProblem(List.of()).map(StructuringRules.Problem::code))
                .contains("POLICY_RULE_COUNT");
        assertThat(StructuringRules.policyProblem(List.of(rule("MAX_VAR", "0.3")))
                        .map(StructuringRules.Problem::code))
                .contains("POLICY_RULE_INVALID");
        assertThat(StructuringRules.policyProblem(List.of(rule("MAX_ZONE_WEIGHT", "1.2")))
                        .map(StructuringRules.Problem::code))
                .contains("POLICY_THRESHOLD_INVALID");
        assertThat(StructuringRules.policyProblem(
                                List.of(rule("MAX_ZONE_WEIGHT", "0.5"), rule("MAX_ZONE_WEIGHT", "0.6")))
                        .map(StructuringRules.Problem::code))
                .contains("POLICY_RULE_DUPLICATE");
    }
}

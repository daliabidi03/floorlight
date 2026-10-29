package tn.esprit.floorlight.risk.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/** Règles de limites à deux niveaux bien formées (RSK-03, ADR-012 D21). */
class LimitRuleChecksTest {

    private static Optional<String> problem(LimitRule... rules) {
        return LimitRuleChecks.problemOf(List.of(rules), "USD", symbol -> symbol.equals("KO"))
                .map(LimitRuleChecks.LimitProblem::code);
    }

    private static LimitRule koRule(String threshold, LimitSeverity severity) {
        return new LimitRule(RiskLimitKind.MAX_POSITION_WEIGHT, Optional.of("KO"), new BigDecimal(threshold), severity);
    }

    @Test
    void aWarningBelowTheBlockingThresholdIsAccepted() {
        assertThat(problem(koRule("0.30", LimitSeverity.WARN), koRule("0.50", LimitSeverity.BLOCK)))
                .isEmpty();
    }

    @Test
    void aWarningAtOrAboveTheBlockingThresholdIsRefused() {
        assertThat(problem(koRule("0.50", LimitSeverity.WARN), koRule("0.50", LimitSeverity.BLOCK)))
                .contains("LIMIT_LEVELS_INVERTED");
        assertThat(problem(koRule("0.70", LimitSeverity.WARN), koRule("0.50", LimitSeverity.BLOCK)))
                .contains("LIMIT_LEVELS_INVERTED");
    }

    @Test
    void theSameThresholdKindTwiceIsRefused() {
        assertThat(problem(koRule("0.30", LimitSeverity.WARN), koRule("0.35", LimitSeverity.WARN)))
                .contains("LIMIT_DUPLICATE");
    }

    @Test
    void thresholdsOfDifferentTargetsAreNotCompared() {
        // Avertissement à 70 % pour KO, blocage général à 60 % : deux limites distinctes
        assertThat(problem(
                        koRule("0.70", LimitSeverity.WARN),
                        LimitRule.general(RiskLimitKind.MAX_POSITION_WEIGHT, "0.60", LimitSeverity.BLOCK)))
                .isEmpty();
    }
}

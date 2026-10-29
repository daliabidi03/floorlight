package tn.esprit.floorlight.risk.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Score et seuils franchis d'une limite à deux niveaux (F-RSK-11, ADR-012 D21), calculés à la main. */
class LimitLevelsTest {

    private static final LimitRule WARN_40 =
            LimitRule.general(RiskLimitKind.MAX_POSITION_WEIGHT, "0.40", LimitSeverity.WARN);
    private static final LimitRule BLOCK_60 =
            LimitRule.general(RiskLimitKind.MAX_POSITION_WEIGHT, "0.60", LimitSeverity.BLOCK);
    private static final LimitLevels BOTH =
            new LimitLevels(RiskLimitKind.MAX_POSITION_WEIGHT, Optional.of(WARN_40), Optional.of(BLOCK_60));
    private static final LimitLevels BLOCK_ONLY =
            new LimitLevels(RiskLimitKind.MAX_POSITION_WEIGHT, Optional.empty(), Optional.of(BLOCK_60));
    private static final LimitLevels WARN_ONLY = new LimitLevels(
            RiskLimitKind.MAX_DAILY_VAR,
            Optional.of(LimitRule.general(RiskLimitKind.MAX_DAILY_VAR, "0.03", LimitSeverity.WARN)),
            Optional.empty());

    @ParameterizedTest(name = "part {0} → score {1}")
    @CsvSource({
        // 60 × part / 0,40 jusqu'à l'avertissement, puis 60 + 40 × (part − 0,40) / 0,20
        "0, 0",
        "0.20, 30",
        "0.40, 60",
        "0.45, 70",
        "0.50, 80",
        "0.60, 100",
        "0.90, 100"
    })
    void withBothThresholdsTheScoreIs60AtTheWarningAnd100AtTheBlocking(String share, String score) {
        assertThat(BOTH.score(new BigDecimal(share))).isEqualByComparingTo(score);
    }

    @ParameterizedTest(name = "part {0} → score {1}")
    @CsvSource({"0.30, 50", "0.36, 60", "0.60, 100", "0.75, 100"})
    void withABlockingThresholdOnlyTheScoreIsProportional(String share, String score) {
        assertThat(BLOCK_ONLY.score(new BigDecimal(share))).isEqualByComparingTo(score);
    }

    @ParameterizedTest(name = "VaR {0} → score {1}")
    @CsvSource({"0.015, 30", "0.03, 60", "0.035, 70", "0.06, 99"})
    void withAWarningOnlyTheScoreStopsAt99(String share, String score) {
        assertThat(WARN_ONLY.score(new BigDecimal(share))).isEqualByComparingTo(score);
    }

    @ParameterizedTest(name = "part {0} → {1}")
    @CsvSource({"0.40, BELOW", "0.4001, WARNING", "0.60, WARNING", "0.6001, BLOCKING"})
    void aThresholdIsCrossedOnlyStrictlyBeyondIt(String share, LimitLevel level) {
        assertThat(BOTH.levelOf(new BigDecimal(share))).isEqualTo(level);
    }

    @Test
    void theHighestCrossedThresholdIsTheBreach() {
        assertThat(BOTH.exceededBy(new BigDecimal("0.65"))).contains(BLOCK_60);
        assertThat(BOTH.exceededBy(new BigDecimal("0.45"))).contains(WARN_40);
        assertThat(BOTH.exceededBy(new BigDecimal("0.35"))).isEmpty();
    }

    @Test
    void aLimitHasAtLeastOneThreshold() {
        assertThatThrownBy(() -> new LimitLevels(RiskLimitKind.MAX_POSITION_WEIGHT, Optional.empty(), Optional.empty()))
                .isInstanceOf(IllegalArgumentException.class);
    }
}

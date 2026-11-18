package tn.esprit.floorlight.risk.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.risk.domain.Composition.Holding;

/**
 * Règles de diversification par secteur et par zone (EXT-144, ADR-090) : la part du secteur et de
 * la zone de l'instrument, mesurée par market-engine, face aux seuils de la plateforme (40 % pour un
 * secteur, 70 % pour une zone, en avertissement) ou à ceux d'une politique adoptée.
 */
class DiversificationRulesTest {

    private static final Composition PORTFOLIO = new Composition(
            "USD",
            new BigDecimal("6000"),
            List.of(new Holding("KO", "EQUITY", "USD", new BigDecimal("30"), new BigDecimal("4000"))));
    private static final List<LimitRule> DEFAULTS = DefaultRiskLimits.completedWith(List.of());
    private static final TradeIntent BUY_AAPL =
            new TradeIntent("AAPL", "EQUITY", "USD", true, new BigDecimal("10"), new BigDecimal("2000"));

    private static ConcentrationChange technology(String before, String after) {
        return new ConcentrationChange(
                RiskLimitKind.MAX_SECTOR_WEIGHT,
                "INFORMATION_TECHNOLOGY",
                "Technologies de l'information",
                new BigDecimal(before),
                new BigDecimal(after));
    }

    private static String normalized(String text) {
        return text.replace(' ', ' ');
    }

    @Test
    void aSectorBeyondFortyPercentWarnsInPlainWords() {
        // 30 % → 50 % : au-delà de l'avertissement de 40 %, sans seuil de blocage par défaut
        PreTradeAssessment assessment = PreTradeEvaluation.evaluate(
                PORTFOLIO, BUY_AAPL, DEFAULTS, Optional.empty(), List.of(technology("0.30", "0.50")));

        assertThat(assessment.isBlocked()).isFalse();
        assertThat(assessment.light()).isEqualTo(RiskLight.ORANGE);
        assertThat(assessment.reasons().stream().map(DiversificationRulesTest::normalized))
                .contains("Avertissement : Secteur Technologies de l'information : 30,0 % → 50,0 % du portefeuille,"
                        + " au-delà du seuil d'avertissement de 40 % : l'ordre passe.");
    }

    @Test
    void aPolicyCanBlockAConcentratedSector() {
        List<LimitRule> policy = DefaultRiskLimits.completedWith(List.of(
                LimitRule.general(RiskLimitKind.MAX_SECTOR_WEIGHT, "0.30", LimitSeverity.WARN),
                LimitRule.general(RiskLimitKind.MAX_SECTOR_WEIGHT, "0.45", LimitSeverity.BLOCK)));

        PreTradeAssessment assessment = PreTradeEvaluation.evaluate(
                PORTFOLIO, BUY_AAPL, policy, Optional.empty(), List.of(technology("0.30", "0.50")));

        assertThat(assessment.isBlocked()).isTrue();
        assertThat(normalized(assessment.blockingReason().orElseThrow()))
                .isEqualTo("Bloqué : Secteur Technologies de l'information : 30,0 % → 50,0 % du portefeuille,"
                        + " au-delà du seuil de blocage de 45 %.");
    }

    @Test
    void withoutMarketEngineTheOrderIsJudgedAsBefore() {
        PreTradeAssessment withRules =
                PreTradeEvaluation.evaluate(PORTFOLIO, BUY_AAPL, DEFAULTS, Optional.empty(), List.of());
        PreTradeAssessment before = PreTradeEvaluation.evaluate(PORTFOLIO, BUY_AAPL, DEFAULTS, Optional.empty());

        assertThat(withRules.usages()).isEqualTo(before.usages());
    }

    @Test
    void sectorsAndZonesAreCheckedTargets() {
        List<LimitRule> rules = List.of(new LimitRule(
                RiskLimitKind.MAX_SECTOR_WEIGHT,
                Optional.of("SPACE_TRAVEL"),
                new BigDecimal("0.30"),
                LimitSeverity.WARN));

        assertThat(LimitRuleChecks.problemOf(rules, "USD", symbol -> true))
                .map(LimitRuleChecks.LimitProblem::code)
                .contains("LIMIT_TARGET_INVALID");
        assertThat(LimitRuleChecks.problemOf(
                        List.of(new LimitRule(
                                RiskLimitKind.MAX_ZONE_WEIGHT,
                                Optional.of("EUROPE"),
                                new BigDecimal("0.50"),
                                LimitSeverity.WARN)),
                        "USD",
                        symbol -> true))
                .isEmpty();
    }
}

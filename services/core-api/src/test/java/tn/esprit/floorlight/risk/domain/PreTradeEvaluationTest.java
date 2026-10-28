package tn.esprit.floorlight.risk.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.risk.domain.Composition.Holding;

/**
 * Feu de risque d'un ordre envisagé (RSK-01, F-RSK-11), sur un portefeuille de 10 000 USD :
 * 6 000 de liquidités, 3 000 de Coca-Cola (30 titres), 1 000 d'Airbus (en euros).
 */
class PreTradeEvaluationTest {

    private static final Composition PORTFOLIO = new Composition(
            "USD",
            new BigDecimal("6000"),
            List.of(
                    new Holding("KO", "EQUITY", "USD", new BigDecimal("30"), new BigDecimal("3000")),
                    new Holding("AIR", "EQUITY", "EUR", new BigDecimal("5"), new BigDecimal("1000"))));
    private static final List<LimitRule> DEFAULTS = DefaultRiskLimits.completedWith(List.of());

    private static TradeIntent buy(String symbol, String currency, String quantity, String amount) {
        return new TradeIntent(symbol, "EQUITY", currency, true, new BigDecimal(quantity), new BigDecimal(amount));
    }

    private static TradeIntent sell(String symbol, String quantity, String amount) {
        return new TradeIntent(symbol, "EQUITY", "USD", false, new BigDecimal(quantity), new BigDecimal(amount));
    }

    private static String normalized(String text) {
        return text.replace(' ', ' ');
    }

    @Test
    void aPurchaseThatPassesTheConcentrationLimitIsBlocked() {
        // 2 000 USD de Coca-Cola : 30 % → 50 %, au-delà de 40 % (bloquante) : utilisation 1,25
        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(PORTFOLIO, buy("KO", "USD", "20", "2000"), DEFAULTS, Optional.empty());

        assertThat(assessment.isBlocked()).isTrue();
        assertThat(assessment.score()).isEqualTo(100);
        assertThat(assessment.light()).isEqualTo(RiskLight.RED);
        assertThat(normalized(assessment.blockingReason().orElseThrow()))
                .isEqualTo("Bloqué : KO : 30,0 % → 50,0 % du portefeuille (limite 40 %, bloquante).");
        assertThat(normalized(assessment.reasons().get(1)))
                .isEqualTo("Actions : 40,0 % → 60,0 % du portefeuille (limite 80 %, alerte).");
    }

    @Test
    void approachingALimitTurnsTheLightOrange() {
        // 500 USD de Coca-Cola : 30 % → 35 % ; 35 / 40 = 0,875 → score 88
        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(PORTFOLIO, buy("KO", "USD", "5", "500"), DEFAULTS, Optional.empty());

        assertThat(assessment.isBlocked()).isFalse();
        assertThat(assessment.score()).isEqualTo(88);
        assertThat(assessment.light()).isEqualTo(RiskLight.ORANGE);
    }

    @Test
    void aSmallForeignPurchaseIsGreenAndShowsItsCurrency() {
        // 200 USD d'Airbus : Airbus 10 % → 12 % (0,30) ; actions 40 % → 42 % (0,525) ;
        // euro 10 % → 12 % (0,20) → 52,5, arrondi au plus proche pair : score 52
        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(PORTFOLIO, buy("AIR", "EUR", "1", "200"), DEFAULTS, Optional.empty());

        assertThat(assessment.score()).isEqualTo(52);
        assertThat(assessment.light()).isEqualTo(RiskLight.GREEN);
        assertThat(assessment.usages()).hasSize(3);
        assertThat(assessment.reasons().stream().map(PreTradeEvaluationTest::normalized))
                .contains("Exposition en EUR : 10,0 % → 12,0 % du portefeuille (limite 60 %, alerte).");
    }

    @Test
    void aSaleThatReducesAnOverweightPositionIsNeverBlocked() {
        // Coca-Cola pèse 60 % (au-delà de 40 %) ; en vendre 10 % la ramène à 50 % : moins grave
        Composition heavy = new Composition(
                "USD",
                new BigDecimal("4000"),
                List.of(new Holding("KO", "EQUITY", "USD", new BigDecimal("60"), new BigDecimal("6000"))));

        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(heavy, sell("KO", "10", "1000"), DEFAULTS, Optional.empty());

        assertThat(assessment.after().positionWeight("KO")).isEqualByComparingTo("0.5");
        assertThat(assessment.isBlocked()).isFalse();
        assertThat(assessment.light()).isEqualTo(RiskLight.RED);
    }

    @Test
    void aPurchaseBeyondTheCashIsBlockedWithTheAmountMissing() {
        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(PORTFOLIO, buy("AIR", "EUR", "35", "7000"), DEFAULTS, Optional.empty());

        assertThat(assessment.isBlocked()).isTrue();
        assertThat(assessment.cashShortfall())
                .hasValueSatisfying(missing -> assertThat(missing).isEqualByComparingTo("1000"));
        assertThat(normalized(assessment.reasons().getFirst()))
                .isEqualTo("Liquidités insuffisantes : l'ordre coûterait environ 7 000,00 USD, il reste 6 000,00 USD.");
    }

    @Test
    void aVarBeyondAWarningLimitTurnsRedWithoutBlocking() {
        // VaR 1,00 % → 3,50 % de la valeur, limite 3 % en alerte : 3,5 / 3 = 1,17 → score 100
        VarChange var = new VarChange(
                new BigDecimal("0.01"), new BigDecimal("0.035"), new BigDecimal("100"), new BigDecimal("350"));

        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(PORTFOLIO, buy("AIR", "EUR", "1", "200"), DEFAULTS, Optional.of(var));

        assertThat(assessment.isBlocked()).isFalse();
        assertThat(assessment.score()).isEqualTo(100);
        assertThat(assessment.light()).isEqualTo(RiskLight.RED);
        assertThat(normalized(assessment.reasons().getFirst()))
                .isEqualTo("VaR 95 % à 1 jour : 1,00 % → 3,50 % de la valeur (limite 3 %, alerte).");
    }

    @Test
    void aFractionalLimitIsWrittenWithItsDecimals() {
        // Limite de VaR réglée à 2,5 % : écrite « 2,5 % », ni arrondie à « 2 % » ni à « 3 % »
        List<LimitRule> rules = DefaultRiskLimits.completedWith(
                List.of(LimitRule.general(RiskLimitKind.MAX_DAILY_VAR, "0.0250", LimitSeverity.WARN)));
        VarChange var = new VarChange(
                new BigDecimal("0.01"), new BigDecimal("0.035"), new BigDecimal("100"), new BigDecimal("350"));

        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(PORTFOLIO, buy("AIR", "EUR", "1", "200"), rules, Optional.of(var));

        assertThat(normalized(assessment.reasons().getFirst()))
                .isEqualTo("VaR 95 % à 1 jour : 1,00 % → 3,50 % de la valeur (limite 2,5 %, alerte).");
    }

    @Test
    void aPortfolioRuleForOneInstrumentReplacesTheGeneralRule() {
        // Coca-Cola autorisée jusqu'à 60 % : 50 / 60 = 0,833 → score 83, sans blocage
        List<LimitRule> rules = DefaultRiskLimits.completedWith(List.of(new LimitRule(
                RiskLimitKind.MAX_POSITION_WEIGHT, Optional.of("KO"), new BigDecimal("0.60"), LimitSeverity.BLOCK)));

        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(PORTFOLIO, buy("KO", "USD", "20", "2000"), rules, Optional.empty());

        assertThat(assessment.isBlocked()).isFalse();
        assertThat(assessment.score()).isEqualTo(83);
    }

    @Test
    void thePlatformRulesFillOnlyTheKindsWithoutAGeneralRule() {
        List<LimitRule> rules = DefaultRiskLimits.completedWith(
                List.of(LimitRule.general(RiskLimitKind.MAX_POSITION_WEIGHT, "0.25", LimitSeverity.WARN)));

        assertThat(rules).hasSize(4);
        assertThat(DefaultRiskLimits.ruleFor(rules, RiskLimitKind.MAX_POSITION_WEIGHT, "KO")
                        .threshold())
                .isEqualByComparingTo("0.25");
        assertThat(DefaultRiskLimits.ruleFor(rules, RiskLimitKind.MAX_DAILY_VAR, "")
                        .threshold())
                .isEqualByComparingTo("0.03");
    }
}

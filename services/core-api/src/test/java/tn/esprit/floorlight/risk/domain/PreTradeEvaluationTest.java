package tn.esprit.floorlight.risk.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.risk.domain.Composition.Holding;

/**
 * Feu de risque d'un ordre envisagé (RSK-01, F-RSK-11), sur un portefeuille de 10 000 USD :
 * 6 000 de liquidités, 3 000 de Coca-Cola (30 titres), 1 000 d'Airbus (en euros). Limites de la
 * plateforme : concentration avec avertissement au-delà de 40 % et blocage au-delà de 60 %
 * (ADR-012 D21), classe d'actifs 80 %, devise 60 %, VaR 3 % (avertissements).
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
        return text.replace('\u202f', ' ');
    }

    @Test
    void aPurchaseBetweenTheTwoConcentrationThresholdsWarnsWithoutBlocking() {
        // 1 500 USD de Coca-Cola : 30 % → 45 %, entre 40 % et 60 % : 60 + 40 × (0,45 − 0,40) / 0,20 = 70
        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(PORTFOLIO, buy("KO", "USD", "15", "1500"), DEFAULTS, Optional.empty());

        assertThat(assessment.isBlocked()).isFalse();
        assertThat(assessment.score()).isEqualTo(70);
        assertThat(assessment.light()).isEqualTo(RiskLight.ORANGE);
        assertThat(assessment.usages().getFirst().levelAfter()).isEqualTo(LimitLevel.WARNING);
        assertThat(normalized(assessment.reasons().getFirst()))
                .isEqualTo("Avertissement : KO : 30,0 % → 45,0 % du portefeuille, au-delà du seuil d'avertissement"
                        + " de 40 % : l'ordre passe, il serait bloqué au-delà de 60 %.");
        // Actions 40 % → 55 % : 60 × 0,55 / 0,80 = 41,25
        assertThat(normalized(assessment.reasons().get(1)))
                .isEqualTo("Actions : 40,0 % → 55,0 % du portefeuille (avertissement au-delà de 80 %).");
    }

    @Test
    void aPurchaseBeyondTheBlockingThresholdIsBlocked() {
        // 3 500 USD de Coca-Cola : 30 % → 65 %, au-delà de 60 %
        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(PORTFOLIO, buy("KO", "USD", "35", "3500"), DEFAULTS, Optional.empty());

        assertThat(assessment.isBlocked()).isTrue();
        assertThat(assessment.score()).isEqualTo(100);
        assertThat(assessment.light()).isEqualTo(RiskLight.RED);
        assertThat(normalized(assessment.blockingReason().orElseThrow()))
                .isEqualTo("Bloqué : KO : 30,0 % → 65,0 % du portefeuille, au-delà du seuil de blocage de 60 %.");
        assertThat(normalized(assessment.reasons().get(1)))
                .isEqualTo("Actions : 40,0 % → 75,0 % du portefeuille (avertissement au-delà de 80 %).");
    }

    @Test
    void belowTheWarningThresholdTheLightStaysGreenAndNamesBothThresholds() {
        // 500 USD de Coca-Cola : 30 % → 35 % : 60 × 0,35 / 0,40 = 52,5, au plus proche pair : 52
        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(PORTFOLIO, buy("KO", "USD", "5", "500"), DEFAULTS, Optional.empty());

        assertThat(assessment.isBlocked()).isFalse();
        assertThat(assessment.score()).isEqualTo(52);
        assertThat(assessment.light()).isEqualTo(RiskLight.GREEN);
        assertThat(normalized(assessment.reasons().getFirst()))
                .isEqualTo("KO : 30,0 % → 35,0 % du portefeuille (avertissement au-delà de 40 %, blocage au-delà"
                        + " de 60 %).");
    }

    @Test
    void aSmallForeignPurchaseIsGreenAndShowsItsCurrency() {
        // 200 USD d'Airbus : Airbus 10 % → 12 % (60 × 0,12 / 0,40 = 18) ; actions 40 % → 42 %
        // (60 × 0,42 / 0,80 = 31,5) ; euro 10 % → 12 % (60 × 0,12 / 0,60 = 12) : 31,5 → 32 (pair)
        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(PORTFOLIO, buy("AIR", "EUR", "1", "200"), DEFAULTS, Optional.empty());

        assertThat(assessment.score()).isEqualTo(32);
        assertThat(assessment.light()).isEqualTo(RiskLight.GREEN);
        assertThat(assessment.usages()).hasSize(3);
        assertThat(assessment.reasons().stream().map(PreTradeEvaluationTest::normalized))
                .contains("Exposition en EUR : 10,0 % → 12,0 % du portefeuille (avertissement au-delà de 60 %).");
    }

    @Test
    void aSaleThatReducesAnOverweightPositionIsNeverBlocked() {
        // Coca-Cola pèse 70 %, au-delà du blocage (60 %) ; en vendre 500 USD la ramène à 65 % : moins grave
        Composition heavy = new Composition(
                "USD",
                new BigDecimal("3000"),
                List.of(new Holding("KO", "EQUITY", "USD", new BigDecimal("70"), new BigDecimal("7000"))));

        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(heavy, sell("KO", "5", "500"), DEFAULTS, Optional.empty());

        assertThat(assessment.after().positionWeight("KO")).isEqualByComparingTo("0.65");
        assertThat(assessment.isBlocked()).isFalse();
        assertThat(assessment.light()).isEqualTo(RiskLight.RED);
        assertThat(normalized(assessment.reasons().getFirst()))
                .isEqualTo("KO : 70,0 % → 65,0 % du portefeuille, encore au-delà du seuil de blocage de 60 % :"
                        + " l'ordre passe, car il réduit cette part.");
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
    void aVarBeyondAWarningOnlyLimitTurnsOrangeWithoutBlocking() {
        // VaR 1,00 % → 3,50 % de la valeur, avertissement à 3 % : 60 × 0,035 / 0,03 = 70
        VarChange var = new VarChange(
                new BigDecimal("0.01"), new BigDecimal("0.035"), new BigDecimal("100"), new BigDecimal("350"));

        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(PORTFOLIO, buy("AIR", "EUR", "1", "200"), DEFAULTS, Optional.of(var));

        assertThat(assessment.isBlocked()).isFalse();
        assertThat(assessment.score()).isEqualTo(70);
        assertThat(assessment.light()).isEqualTo(RiskLight.ORANGE);
        assertThat(normalized(assessment.reasons().getFirst()))
                .isEqualTo("Avertissement : VaR 95 % à 1 jour : 1,00 % → 3,50 % de la valeur, au-delà du seuil"
                        + " d'avertissement de 3 % : l'ordre passe.");
    }

    @Test
    void aWarningOnlyLimitNeverTurnsTheLightRed() {
        // VaR 1,00 % → 6,00 % : 60 × 0,06 / 0,03 = 120, plafonné à 99 sans seuil de blocage
        VarChange var = new VarChange(
                new BigDecimal("0.01"), new BigDecimal("0.06"), new BigDecimal("100"), new BigDecimal("600"));

        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(PORTFOLIO, buy("AIR", "EUR", "1", "200"), DEFAULTS, Optional.of(var));

        assertThat(assessment.score()).isEqualTo(99);
        assertThat(assessment.light()).isEqualTo(RiskLight.ORANGE);
        assertThat(assessment.isBlocked()).isFalse();
    }

    @Test
    void aFractionalLimitIsWrittenWithItsDecimals() {
        // Avertissement de VaR réglé à 2,5 % : écrit « 2,5 % », ni arrondi à « 2 % » ni à « 3 % »
        List<LimitRule> rules = DefaultRiskLimits.completedWith(
                List.of(LimitRule.general(RiskLimitKind.MAX_DAILY_VAR, "0.0250", LimitSeverity.WARN)));
        VarChange var = new VarChange(
                new BigDecimal("0.01"), new BigDecimal("0.035"), new BigDecimal("100"), new BigDecimal("350"));

        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(PORTFOLIO, buy("AIR", "EUR", "1", "200"), rules, Optional.of(var));

        assertThat(normalized(assessment.reasons().getFirst()))
                .isEqualTo("Avertissement : VaR 95 % à 1 jour : 1,00 % → 3,50 % de la valeur, au-delà du seuil"
                        + " d'avertissement de 2,5 % : l'ordre passe.");
    }

    @Test
    void aPortfolioRuleForOneInstrumentReplacesBothGeneralThresholds() {
        // Coca-Cola : un seul seuil, blocage à 60 %, sans avertissement : 100 × 0,50 / 0,60 = 83,3 → 83
        List<LimitRule> rules = DefaultRiskLimits.completedWith(List.of(new LimitRule(
                RiskLimitKind.MAX_POSITION_WEIGHT, Optional.of("KO"), new BigDecimal("0.60"), LimitSeverity.BLOCK)));

        PreTradeAssessment assessment =
                PreTradeEvaluation.evaluate(PORTFOLIO, buy("KO", "USD", "20", "2000"), rules, Optional.empty());

        assertThat(assessment.isBlocked()).isFalse();
        assertThat(assessment.score()).isEqualTo(83);
        assertThat(normalized(assessment.reasons().getFirst()))
                .isEqualTo("KO : 30,0 % → 50,0 % du portefeuille (blocage au-delà de 60 %).");
    }

    @Test
    void theDefaultConcentrationLimitWarnsAt40AndBlocksAt60() {
        LimitLevels levels = DefaultRiskLimits.levelsFor(DEFAULTS, RiskLimitKind.MAX_POSITION_WEIGHT, "KO");

        assertThat(levels.warningThreshold())
                .hasValueSatisfying(at -> assertThat(at).isEqualByComparingTo("0.40"));
        assertThat(levels.blockingThreshold())
                .hasValueSatisfying(at -> assertThat(at).isEqualByComparingTo("0.60"));
    }

    @Test
    void thePlatformRulesFillOnlyTheKindsWithoutAGeneralRule() {
        List<LimitRule> rules = DefaultRiskLimits.completedWith(
                List.of(LimitRule.general(RiskLimitKind.MAX_POSITION_WEIGHT, "0.25", LimitSeverity.WARN)));

        // La règle du portefeuille remplace les deux seuils de concentration de la plateforme ; restent la
        // classe, la devise, la VaR, le secteur et la zone (EXT-144)
        assertThat(rules).hasSize(6);
        LimitLevels concentration = DefaultRiskLimits.levelsFor(rules, RiskLimitKind.MAX_POSITION_WEIGHT, "KO");
        assertThat(concentration.warningThreshold())
                .hasValueSatisfying(at -> assertThat(at).isEqualByComparingTo("0.25"));
        assertThat(concentration.blockingThreshold()).isEmpty();
        assertThat(DefaultRiskLimits.levelsFor(rules, RiskLimitKind.MAX_DAILY_VAR, "")
                        .warningThreshold())
                .hasValueSatisfying(at -> assertThat(at).isEqualByComparingTo("0.03"));
    }
}

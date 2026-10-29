package tn.esprit.floorlight.risk.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.risk.domain.Composition.Holding;

/**
 * Feu de risque du portefeuille tel qu'il est (RSK-01, F-RSK-11), sur 10 000 USD avec 1 000 USD
 * d'Airbus (en euros) et une part de Coca-Cola qui varie. Limites de la plateforme : concentration
 * avec avertissement au-delà de 40 % et blocage au-delà de 60 %, classe d'actifs 80 %, devise 60 %,
 * VaR 3 % (avertissements).
 */
class CurrentRiskLightTest {

    private static final List<LimitRule> DEFAULTS = DefaultRiskLimits.completedWith(List.of());

    /** 10 000 USD : Coca-Cola pour `cocaCola`, 1 000 d'Airbus, le reste en liquidités. */
    private static Composition withCocaCola(String cocaCola) {
        BigDecimal cash = new BigDecimal("9000").subtract(new BigDecimal(cocaCola));
        return new Composition(
                "USD",
                cash,
                List.of(
                        new Holding("KO", "EQUITY", "USD", new BigDecimal("30"), new BigDecimal(cocaCola)),
                        new Holding("AIR", "EQUITY", "EUR", new BigDecimal("5"), new BigDecimal("1000"))));
    }

    private static String normalized(String text) {
        return text.replace(' ', ' ');
    }

    @Test
    void farFromEveryLimitTheLightIsGreenAndMeasuresEachHoldingClassCurrencyAndTheVar() {
        CurrentRiskLight light =
                CurrentRiskLight.of(withCocaCola("3000"), DEFAULTS, Optional.of(new BigDecimal("0.015")));

        // KO 30 % : 60 × 0,30 / 0,40 = 45 ; Actions 40 % : 60 × 0,40 / 0,80 = 30 ; VaR 1,5 % : 60 × 0,015 / 0,03
        // = 30 ; AIR 10 % : 15 ; EUR 10 % : 60 × 0,10 / 0,60 = 10
        assertThat(light.score()).isEqualTo(45);
        assertThat(light.light()).isEqualTo(RiskLight.GREEN);
        assertThat(light.isVarMeasured()).isTrue();
        assertThat(light.usages()).extracting(LimitUsage::scoreAfter).containsExactly(45, 30, 30, 15, 10);
        assertThat(light.usages())
                .extracting(LimitUsage::kind)
                .containsExactly(
                        RiskLimitKind.MAX_POSITION_WEIGHT,
                        RiskLimitKind.MAX_ASSET_CLASS_WEIGHT,
                        RiskLimitKind.MAX_DAILY_VAR,
                        RiskLimitKind.MAX_POSITION_WEIGHT,
                        RiskLimitKind.MAX_CURRENCY_WEIGHT);
        assertThat(light.reasons().stream().map(CurrentRiskLightTest::normalized))
                .containsExactly(
                        "KO : 30,0 % du portefeuille (avertissement au-delà de 40 %, blocage au-delà de 60 %).",
                        "Actions : 40,0 % du portefeuille (avertissement au-delà de 80 %).",
                        "VaR 95 % à 1 jour : 1,50 % de la valeur (avertissement au-delà de 3 %).");
    }

    @Test
    void betweenTheTwoConcentrationThresholdsTheLightIsOrangeAndSaysWhatWouldBeBlocked() {
        // KO 45 % : 60 + 40 × (0,45 − 0,40) / 0,20 = 70
        CurrentRiskLight light = CurrentRiskLight.of(withCocaCola("4500"), DEFAULTS, Optional.empty());

        assertThat(light.score()).isEqualTo(70);
        assertThat(light.light()).isEqualTo(RiskLight.ORANGE);
        assertThat(light.isVarMeasured()).isFalse();
        assertThat(normalized(light.reasons().getFirst()))
                .isEqualTo("Avertissement : KO : 45,0 % du portefeuille, au-delà du seuil d'avertissement de 40 % ;"
                        + " un ordre qui l'augmente serait bloqué au-delà de 60 %.");
    }

    @Test
    void beyondTheBlockingThresholdAfterAMarketMoveTheLightIsRed() {
        // KO 65 %, au-delà de 60 % : 100 ; Actions 75 % : 60 × 0,75 / 0,80 = 56,25, arrondi à 56
        CurrentRiskLight light = CurrentRiskLight.of(withCocaCola("6500"), DEFAULTS, Optional.empty());

        assertThat(light.score()).isEqualTo(100);
        assertThat(light.light()).isEqualTo(RiskLight.RED);
        assertThat(light.usages()).extracting(LimitUsage::scoreAfter).startsWith(100, 56);
        assertThat(normalized(light.reasons().getFirst()))
                .isEqualTo("Au-delà du seuil de blocage : KO : 65,0 % du portefeuille, plus de 60 % : un ordre qui"
                        + " l'augmente est bloqué, un ordre qui la réduit passe.");
    }

    @Test
    void aLimitWithoutBlockingThresholdNeverTurnsTheLightRed() {
        // VaR 6 %, le double du seuil d'avertissement de 3 %, sans seuil de blocage : 99 au plus
        CurrentRiskLight light =
                CurrentRiskLight.of(withCocaCola("3000"), DEFAULTS, Optional.of(new BigDecimal("0.06")));

        assertThat(light.score()).isEqualTo(99);
        assertThat(light.light()).isEqualTo(RiskLight.ORANGE);
        assertThat(normalized(light.reasons().getFirst()))
                .isEqualTo("Avertissement : VaR 95 % à 1 jour : 6,00 % de la valeur, au-delà du seuil"
                        + " d'avertissement de 3 %.");
    }

    @Test
    void aPortfolioWithoutPositionIsGreenWithNothingToMeasure() {
        CurrentRiskLight light = CurrentRiskLight.of(
                new Composition("USD", new BigDecimal("10000"), List.of()), DEFAULTS, Optional.empty());

        assertThat(light.score()).isZero();
        assertThat(light.light()).isEqualTo(RiskLight.GREEN);
        assertThat(light.usages()).isEmpty();
        assertThat(light.reasons()).isEmpty();
    }
}

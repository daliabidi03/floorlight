package tn.esprit.floorlight.risk.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

/** Feu d'une position imaginaire de la page d'accueil (ADR-015 D3, F-RSK-12), calculé à la main. */
class RiskPreviewTest {

    private static final BigDecimal PRICE = new BigDecimal("100");
    private static final BigDecimal VOLATILITY_20 = new BigDecimal("0.20");

    @Test
    void aSmallPositionIsGreenWithItsParametricVar() {
        RiskPreview preview = RiskPreview.of(new BigDecimal("200"), PRICE, VOLATILITY_20);

        // 200 × 100 = 20 000 USD, soit 20 % du capital virtuel de 100 000 USD
        assertThat(preview.positionValue()).isEqualByComparingTo("20000.00");
        assertThat(preview.positionWeight()).isEqualByComparingTo("0.200000");
        // σ jour = 0,20 / √252 = 0,012598816 ; 1,644854 × 0,012598816 = 0,0207232 ; × 20 000 = 414,46 USD
        assertThat(preview.dailyVolatility()).isEqualByComparingTo("0.012598816");
        assertThat(preview.valueAtRisk()).isEqualByComparingTo("414.46");
        assertThat(preview.varRatio()).isEqualByComparingTo("0.004145");
        // Part de 20 % pour un avertissement à 40 % : score 60 × 0,20 / 0,40 = 30, vert
        assertThat(preview.light().score()).isEqualTo(30);
        assertThat(preview.light().light()).isEqualTo(RiskLight.GREEN);
    }

    @Test
    void aPositionBeyondTheWarningThresholdIsOrange() {
        RiskPreview preview = RiskPreview.of(new BigDecimal("500"), PRICE, VOLATILITY_20);

        // 50 % : 60 + 40 × (0,50 − 0,40) / (0,60 − 0,40) = 80
        assertThat(preview.light().score()).isEqualTo(80);
        assertThat(preview.light().light()).isEqualTo(RiskLight.ORANGE);
        // Espaces insécables du format français (« 50,0 % ») ramenés à des espaces simples
        assertThat(preview.light().reasons().getFirst().replace('\u202F', ' ').replace('\u00A0', ' '))
                .startsWith("Avertissement : Action de démonstration : 50,0 % du portefeuille");
    }

    @Test
    void aPositionBeyondTheBlockingThresholdIsRed() {
        RiskPreview preview = RiskPreview.of(new BigDecimal("700"), PRICE, VOLATILITY_20);

        assertThat(preview.light().score()).isEqualTo(100);
        assertThat(preview.light().light()).isEqualTo(RiskLight.RED);
    }

    @Test
    void aHigherVolatilityRaisesTheVarProportionally() {
        RiskPreview calm = RiskPreview.of(new BigDecimal("200"), PRICE, VOLATILITY_20);
        RiskPreview stormy = RiskPreview.of(new BigDecimal("200"), PRICE, new BigDecimal("0.80"));

        // σ quatre fois plus grande : VaR quatre fois plus grande (1 657,86 USD)
        assertThat(stormy.valueAtRisk()).isEqualByComparingTo("1657.86");
        assertThat(stormy.valueAtRisk().divide(calm.valueAtRisk(), 2, java.math.RoundingMode.HALF_EVEN))
                .isEqualByComparingTo("4.00");
    }

    @Test
    void anEmptyPositionIsGreenAndAPositionAboveTheCapitalIsRefused() {
        assertThat(RiskPreview.of(BigDecimal.ZERO, PRICE, VOLATILITY_20).light().light())
                .isEqualTo(RiskLight.GREEN);
        assertThatThrownBy(() -> RiskPreview.of(new BigDecimal("1001"), PRICE, VOLATILITY_20))
                .isInstanceOf(IllegalArgumentException.class);
    }
}

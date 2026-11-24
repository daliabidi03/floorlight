package tn.esprit.floorlight.market;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Le mode d'un prix d'après sa source (ADR-107 D1). */
class PriceModeTest {

    @Test
    void aCurvePriceBelongsToTheRealDelayedMode() {
        // Une obligation est calculée sur la courbe officielle, qui n'existe qu'en Réel différé
        assertThat(PriceMode.ofSource("COMPUTED_FROM_CURVE")).contains(PriceMode.REAL_DELAYED);
        assertThat(PriceMode.ofSource("REAL_DELAYED")).contains(PriceMode.REAL_DELAYED);
    }

    @Test
    void replayAndSimulationKeepTheirMode() {
        assertThat(PriceMode.ofSource("HISTORICAL_REPLAY")).contains(PriceMode.HISTORICAL_REPLAY);
        assertThat(PriceMode.ofSource("SIMULATED")).contains(PriceMode.SIMULATED);
    }

    @Test
    void anUnrecordedOrUnknownSourceHasNoMode() {
        assertThat(PriceMode.ofSource(null)).isEmpty();
        assertThat(PriceMode.ofSource("YAHOO_FINANCE")).isEmpty();
    }

    @Test
    void anUnknownSourceNeverCountsAsARealPrice() {
        // Le plus prudent : un ordre passé sur un prix réel ne s'exécute jamais sur une source inconnue
        LatestPrice unknown = new LatestPrice("KO", java.math.BigDecimal.ONE, java.math.BigDecimal.ONE, "OTHER", null);
        assertThat(unknown.mode()).isEqualTo(PriceMode.SIMULATED);
    }

    @Test
    void ordersFromBeforeTheRecordingWaitForARealPrice() {
        assertThat(PriceMode.BEFORE_RECORDING).isEqualTo(PriceMode.REAL_DELAYED);
    }
}

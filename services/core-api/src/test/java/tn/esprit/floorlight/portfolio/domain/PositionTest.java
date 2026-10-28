package tn.esprit.floorlight.portfolio.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

/**
 * Prix moyen, base de coût et P&L réalisé : exemples calculés à la main (docs/formules.md, F-TRD-08,
 * F-TRD-09). Montants en dollars, frais compris.
 */
class PositionTest {

    private static final Instant MONDAY = Instant.parse("2026-10-26T14:00:00Z");

    private static Trade buy(String quantity, String price, String fee) {
        BigDecimal settlement = new BigDecimal(quantity).multiply(new BigDecimal(price));
        return new Trade(new BigDecimal(quantity), new BigDecimal(price), settlement, new BigDecimal(fee), MONDAY);
    }

    private static Trade sell(String quantity, String price, String fee) {
        BigDecimal settlement = new BigDecimal(quantity).multiply(new BigDecimal(price));
        return new Trade(
                new BigDecimal(quantity).negate(), new BigDecimal(price), settlement, new BigDecimal(fee), MONDAY);
    }

    private static Position opened(Trade first) {
        return Position.open(
                UUID.randomUUID(), UUID.randomUUID(), "AAPL", "EQUITY", "USD", ReferenceCurrency.USD, first);
    }

    @Nested
    class ALongPosition {

        @Test
        void twoBuysAverageThePriceAndAddTheirCostWithFees() {
            // 10 à 100 (frais 1) puis 10 à 120 (frais 1,20) : prix moyen (1 000 + 1 200) / 20 = 110 ;
            // base de coût 1 001 + 1 201,20 = 2 202,20 USD
            Position position = opened(buy("10", "100", "1"));

            PositionChange change = position.apply(buy("10", "120", "1.20"));

            assertThat(position.quantity()).isEqualByComparingTo("20");
            assertThat(position.averagePrice()).isEqualByComparingTo("110");
            assertThat(position.costBasis()).isEqualTo(new BigDecimal("2202.20"));
            assertThat(change.realizedPnl()).isEqualByComparingTo("0");
        }

        @Test
        void aPartialSaleRealizesItsShareOfTheCost() {
            // Vente de 5 sur 20 à 130 (frais 0,65) : reçu 650 − 0,65 = 649,35 ; part de la base
            // 2 202,20 × 5 / 20 = 550,55 ; réalisé 649,35 − 550,55 = 98,80 USD
            Position position = opened(buy("10", "100", "1"));
            position.apply(buy("10", "120", "1.20"));

            PositionChange change = position.apply(sell("5", "130", "0.65"));

            assertThat(change.realizedPnl()).isEqualTo(new BigDecimal("98.80"));
            assertThat(position.quantity()).isEqualByComparingTo("15");
            assertThat(position.averagePrice()).isEqualByComparingTo("110");
            assertThat(position.costBasis()).isEqualTo(new BigDecimal("1651.65"));
            assertThat(position.isClosed()).isFalse();
        }

        @Test
        void sellingEverythingClosesThePositionWithItsTotalResult() {
            // Puis 15 à 90 (frais 1,35) : reçu 1 348,65 ; toute la base 1 651,65 ; réalisé −303,00.
            // Total −204,20 USD = liquidités reçues 649,35 + 1 348,65 − payées 1 001 − 1 201,20.
            // Prix de sortie moyen (5 × 130 + 15 × 90) / 20 = 100
            Position position = opened(buy("10", "100", "1"));
            position.apply(buy("10", "120", "1.20"));
            position.apply(sell("5", "130", "0.65"));

            PositionChange change = position.apply(sell("15", "90", "1.35"));

            assertThat(change.realizedPnl()).isEqualTo(new BigDecimal("-303.00"));
            assertThat(position.realizedPnl()).isEqualTo(new BigDecimal("-204.20"));
            assertThat(position.quantity()).isEqualByComparingTo("0");
            assertThat(position.costBasis()).isEqualByComparingTo("0");
            assertThat(position.averageExitPrice())
                    .hasValueSatisfying(price -> assertThat(price).isEqualByComparingTo("100"));
            assertThat(position.isClosed()).isTrue();
            assertThat(position.closeReason()).contains(CloseReason.TRADED);
        }

        @Test
        void aClosedPositionTakesNoMoreTrades() {
            Position position = opened(buy("10", "100", "0"));
            position.apply(sell("10", "100", "0"));

            assertThatThrownBy(() -> position.apply(buy("1", "100", "0"))).isInstanceOf(IllegalStateException.class);
        }
    }

    /** Vente à découvert : fermée en Phase 4, mais le calcul est prêt (ADR-012 D1). */
    @Nested
    class AShortPosition {

        @Test
        void buyingBackLowerRealizesAGain() {
            // Vente de 10 à 100 (frais 1) : reçu 999, base −999 ; rachat à 90 (frais 0,90) : payé
            // 900,90 ; réalisé −900,90 − (−999) = +98,10 USD
            Position position = opened(sell("10", "100", "1"));

            PositionChange change = position.apply(buy("10", "90", "0.90"));

            assertThat(position.costBasis()).isEqualByComparingTo("0");
            assertThat(change.realizedPnl()).isEqualTo(new BigDecimal("98.10"));
            assertThat(position.isClosed()).isTrue();
        }

        @Test
        void aSaleLargerThanTheLongPositionTurnsItShort() {
            // Long de 10 (base 1 001) ; vente de 15 à 110 (frais 1,65) : 10 ferment la position,
            // reçu 1 648,35 × 10 / 15 = 1 098,90, réalisé 97,90 ; les 5 autres ouvrent une position
            // vendeuse : montant 550,00, frais 0,55
            Position position = opened(buy("10", "100", "1"));

            PositionChange change = position.apply(sell("15", "110", "1.65"));

            assertThat(change.realizedPnl()).isEqualTo(new BigDecimal("97.90"));
            assertThat(position.isClosed()).isTrue();
            assertThat(change.remainder()).hasValueSatisfying(remainder -> {
                assertThat(remainder.signedQuantity()).isEqualByComparingTo("-5");
                assertThat(remainder.settlement()).isEqualTo(new BigDecimal("550.00"));
                assertThat(remainder.fee()).isEqualTo(new BigDecimal("0.55"));
            });
        }
    }

    @Test
    void aResetRemovesThePositionWithoutSellingIt() {
        Position position = opened(buy("10", "100", "1"));

        position.closeForReset(MONDAY);

        assertThat(position.isClosed()).isTrue();
        assertThat(position.closeReason()).contains(CloseReason.RESET);
        assertThat(position.quantity()).isEqualByComparingTo("10");
        assertThat(position.realizedPnl()).isEqualByComparingTo("0");
    }
}

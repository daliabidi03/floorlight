package tn.esprit.floorlight.trading.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Vie d'un ordre : exécutions partielles, prix moyen, fin (TRD-01, TRD-02). */
class OrderTest {

    private static final Instant NOW = Instant.parse("2026-10-27T14:00:00Z");
    private static final Instant CLOSE = Instant.parse("2026-10-27T20:00:00Z");

    private static Order limitBuy(String quantity, TimeInForce validity) {
        OrderTicket ticket = new OrderTicket(
                "AAPL",
                OrderSide.BUY,
                OrderType.LIMIT,
                new BigDecimal(quantity),
                new BigDecimal("250"),
                null,
                validity);
        return Order.place(
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                ticket,
                OrderSource.MANUAL,
                CLOSE,
                NOW);
    }

    @Test
    void twoPartialFillsAverageTheirPrices() {
        // 1 000 à 249,90 puis 3 000 à 250,00 : (249 900 + 750 000) / 4 000 = 249,975
        Order order = limitBuy("4000", TimeInForce.GTC);

        order.recordFill(new BigDecimal("1000"), new BigDecimal("249.90"), false, NOW);
        assertThat(order.status()).isEqualTo(OrderStatus.PARTIALLY_FILLED);
        assertThat(order.remainingQuantity()).isEqualByComparingTo("3000");

        order.recordFill(new BigDecimal("3000"), new BigDecimal("250.00"), false, NOW);
        assertThat(order.status()).isEqualTo(OrderStatus.FILLED);
        assertThat(order.averageFillPrice())
                .hasValueSatisfying(price -> assertThat(price).isEqualByComparingTo("249.975"));
    }

    /**
     * Défaut du 04/11/2026 : chaque cours d'un instrument simulé, un par seconde, interrogeait le
     * moteur pour chaque ordre en attente, y compris très loin de sa limite. À l'achat, le prix
     * acheteur vaut au moins le cours : au-dessus de la limite, l'ordre attend à coup sûr.
     */
    @Test
    void aLimitBuyWaitingForItsLimitKeepsWaitingWhileThePriceStaysAbove() {
        Order order = limitBuy("10", TimeInForce.GTC);
        BigDecimal limit = order.limitPrice().orElseThrow();
        order.waitFor(WaitReason.LIMIT_NOT_REACHED.name(), "Limite non atteinte.", false, NOW);

        assertThat(order.keepsWaitingAt(limit.add(BigDecimal.ONE))).isTrue();
        assertThat(order.keepsWaitingAt(limit))
                .as("à la limite, le modèle décide")
                .isFalse();
        assertThat(order.keepsWaitingAt(limit.subtract(BigDecimal.ONE))).isFalse();
    }

    @Test
    void anOrderWaitingForAnotherReasonAlwaysGoesBackToTheModel() {
        Order order = limitBuy("10", TimeInForce.GTC);
        BigDecimal aboveLimit = order.limitPrice().orElseThrow().add(BigDecimal.ONE);

        order.waitFor(WaitReason.MARKET_CLOSED.name(), "Marché fermé.", false, NOW);

        assertThat(order.keepsWaitingAt(aboveLimit)).isFalse();
    }

    @Test
    void anOrderCannotBeFilledBeyondItsQuantity() {
        Order order = limitBuy("10", TimeInForce.GTC);

        assertThatThrownBy(() -> order.recordFill(new BigDecimal("11"), new BigDecimal("250"), false, NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void aFinishedOrderCannotChangeAnyMore() {
        Order order = limitBuy("10", TimeInForce.GTC);
        order.cancel("CANCELLED_BY_USER", "Annulé par vous.", NOW);

        assertThat(order.isActive()).isFalse();
        assertThatThrownBy(() -> order.cancel("CANCELLED_BY_USER", "Annulé par vous.", NOW))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void onlyADayOrderEndsWithItsSession() {
        Order day = limitBuy("10", TimeInForce.DAY);
        Order goodTillCancelled = limitBuy("10", TimeInForce.GTC);

        assertThat(day.hasExpiredAt(CLOSE)).isTrue();
        assertThat(day.hasExpiredAt(CLOSE.minusSeconds(1))).isFalse();
        assertThat(goodTillCancelled.expiresAt()).isEmpty();
        assertThat(goodTillCancelled.hasExpiredAt(CLOSE.plusSeconds(86_400))).isFalse();
    }

    @Test
    void aMarketOrderKeepsNoPrice() {
        OrderTicket ticket = new OrderTicket(
                "AAPL",
                OrderSide.SELL,
                OrderType.MARKET,
                BigDecimal.ONE,
                new BigDecimal("1"),
                new BigDecimal("2"),
                TimeInForce.DAY);

        Order order = Order.place(
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                ticket,
                OrderSource.MANUAL,
                CLOSE,
                NOW);

        assertThat(order.limitPrice()).isEmpty();
        assertThat(order.stopPrice()).isEmpty();
    }
}

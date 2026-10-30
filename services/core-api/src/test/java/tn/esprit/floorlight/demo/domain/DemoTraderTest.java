package tn.esprit.floorlight.demo.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.SplittableRandom;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.demo.domain.DemoOrder.Side;
import tn.esprit.floorlight.demo.domain.DemoOrder.Type;

/** Décisions des clients de démonstration, tirées au sort avec une graine fixe (ADR-017). */
class DemoTraderTest {

    private static final DemoInstrument COCA_COLA =
            new DemoInstrument("KO", "EQUITY", "USD", new BigDecimal("0.01"), BigDecimal.ONE);
    private static final DemoInstrument AIRBUS =
            new DemoInstrument("AIR", "EQUITY", "EUR", new BigDecimal("0.01"), BigDecimal.ONE);
    private static final DemoInstrument WTI =
            new DemoInstrument("CL", "COMMODITY", "USD", new BigDecimal("0.01"), BigDecimal.ONE);
    private static final List<OpenInstrument> OPEN = List.of(
            new OpenInstrument(COCA_COLA, new BigDecimal("91.41")),
            new OpenInstrument(AIRBUS, new BigDecimal("190.50")),
            new OpenInstrument(WTI, new BigDecimal("72.10")));
    private static final ReplayedRates RATES = new ReplayedRates(Map.of("EURUSD", new BigDecimal("1.10")));
    private static final UUID PORTFOLIO = UUID.fromString("11111111-2222-3333-4444-555555555555");

    private static PortfolioView cashOnly(String currency, String cash) {
        return new PortfolioView(PORTFOLIO, currency, new BigDecimal(cash), new BigDecimal(cash), List.of());
    }

    @Test
    void theSameSeedGivesTheSameDecisions() {
        List<DemoOrder> first =
                DemoTrader.decide(new SplittableRandom(7), DemoProfile.ACTIVE, cashOnly("USD", "50000"), OPEN, RATES);
        List<DemoOrder> second =
                DemoTrader.decide(new SplittableRandom(7), DemoProfile.ACTIVE, cashOnly("USD", "50000"), OPEN, RATES);

        assertThat(first).isNotEmpty().isEqualTo(second);
    }

    @Test
    void aPurchaseStaysInTheProfileClassesAndWithinTheCash() {
        PortfolioView portfolio = cashOnly("EUR", "5000");
        for (int seed = 0; seed < 200; seed++) {
            List<DemoOrder> orders =
                    DemoTrader.decide(new SplittableRandom(seed), DemoProfile.BEGINNER, portfolio, OPEN, RATES);
            for (DemoOrder order : orders) {
                // Débutant : des actions seulement, jamais le pétrole
                assertThat(order.symbol()).isIn("KO", "AIR");
                assertThat(order.side()).isEqualTo(Side.BUY);
                BigDecimal price = order.limitPrice() != null
                        ? order.limitPrice()
                        : OPEN.stream()
                                .filter(item -> item.instrument().symbol().equals(order.symbol()))
                                .findFirst()
                                .orElseThrow()
                                .price();
                BigDecimal costInEuros = order.quantity()
                        .multiply(price)
                        .divide(
                                order.symbol().equals("KO") ? new BigDecimal("1.10") : BigDecimal.ONE,
                                2,
                                java.math.RoundingMode.HALF_EVEN);
                assertThat(costInEuros).isLessThanOrEqualTo(new BigDecimal("4750"));
            }
        }
    }

    @Test
    void ordersCoverEveryTypeAndBuysAreOftenProtected() {
        List<DemoOrder> orders = IntStream.range(0, 400)
                .mapToObj(seed -> DemoTrader.decide(
                        new SplittableRandom(seed), DemoProfile.SPECULATIVE, cashOnly("USD", "40000"), OPEN, RATES))
                .flatMap(List::stream)
                .toList();

        assertThat(orders).extracting(DemoOrder::type).contains(Type.MARKET, Type.LIMIT, Type.STOP, Type.STOP_LIMIT);
        assertThat(orders).filteredOn(DemoOrder::hasProtection).isNotEmpty();
        // Un stop-loss est sous le cours du moment, un objectif au-dessus
        assertThat(orders).filteredOn(order -> order.stopLossPrice() != null).allSatisfy(order -> {
            assertThat(order.stopLossPrice()).isLessThan(order.takeProfitPrice());
        });
        // Un ordre limite d'achat attend sous le cours, un stop d'achat au-dessus
        assertThat(orders)
                .filteredOn(order -> order.type() == Type.LIMIT && order.side() == Side.BUY)
                .allSatisfy(order -> assertThat(order.limitPrice()).isLessThan(priceOf(order.symbol())));
        assertThat(orders)
                .filteredOn(order -> order.type() == Type.STOP)
                .allSatisfy(order -> assertThat(order.stopPrice()).isGreaterThan(priceOf(order.symbol())));
    }

    @Test
    void aHoldingInSessionCanBeSoldWhollyOrByHalf() {
        PortfolioView holder = new PortfolioView(
                PORTFOLIO,
                "USD",
                new BigDecimal("1000"),
                new BigDecimal("10000"),
                List.of(new PortfolioView.Holding("KO", new BigDecimal("100"))));
        List<DemoOrder> sales = IntStream.range(0, 200)
                .mapToObj(
                        seed -> DemoTrader.decide(new SplittableRandom(seed), DemoProfile.ACTIVE, holder, OPEN, RATES))
                .flatMap(List::stream)
                .filter(order -> order.side() == Side.SELL)
                .toList();

        assertThat(sales)
                .isNotEmpty()
                .allSatisfy(order -> assertThat(order.symbol()).isEqualTo("KO"));
        assertThat(sales).extracting(order -> order.quantity().intValue()).contains(100, 50);
    }

    @Test
    void nothingIsBoughtWhenNoProfileClassIsInSession() {
        List<OpenInstrument> oilOnly = List.of(new OpenInstrument(WTI, new BigDecimal("72.10")));

        assertThat(DemoTrader.decide(
                        new SplittableRandom(1), DemoProfile.BEGINNER, cashOnly("EUR", "5000"), oilOnly, RATES))
                .isEmpty();
    }

    @Test
    void onlyOrdersWaitingForMoreThanTenDaysMayBeCancelled() {
        LocalDate today = LocalDate.of(2026, 9, 15);
        UUID old = UUID.randomUUID();
        UUID recent = UUID.randomUUID();
        List<PendingDemoOrder> pending = List.of(
                new PendingDemoOrder(old, today.minusDays(11)), new PendingDemoOrder(recent, today.minusDays(3)));

        List<UUID> cancelled = IntStream.range(0, 50)
                .mapToObj(seed -> DemoTrader.staleOrdersToCancel(new SplittableRandom(seed), pending, today))
                .flatMap(List::stream)
                .toList();

        assertThat(cancelled).isNotEmpty().containsOnly(old);
    }

    private static BigDecimal priceOf(String symbol) {
        return OPEN.stream()
                .filter(item -> item.instrument().symbol().equals(symbol))
                .findFirst()
                .orElseThrow()
                .price();
    }
}

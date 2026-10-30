package tn.esprit.floorlight.demo.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.random.RandomGenerator;
import java.util.stream.Collectors;
import tn.esprit.floorlight.demo.domain.DemoOrder.Side;
import tn.esprit.floorlight.demo.domain.DemoOrder.Type;
import tn.esprit.floorlight.demo.domain.DemoOrder.Validity;

/**
 * Décisions d'un client de démonstration à un instant rejoué (ADR-017) : vendre une position ou
 * acheter un instrument en séance, avec le type d'ordre, la taille et la protection de son profil.
 * Le hasard vient d'un générateur à graine fixe : le même rejeu donne les mêmes décisions.
 */
public final class DemoTrader {

    /** Les liquidités gardées après un achat : jamais tout le portefeuille sur un ordre. */
    static final BigDecimal CASH_KEPT = new BigDecimal("0.05");
    /** Écart des ordres limite et stop au cours du moment, de 0,5 % à 2 %. */
    static final double MINIMUM_GAP = 0.005;

    static final double MAXIMUM_GAP = 0.02;
    /** Stop-loss de 5 à 10 % sous le cours, take-profit de 8 à 20 % au-dessus, suiveur de 3 à 8 %. */
    static final double MINIMUM_STOP_LOSS = 0.05;

    static final double MAXIMUM_STOP_LOSS = 0.10;
    static final double MINIMUM_TAKE_PROFIT = 0.08;
    static final double MAXIMUM_TAKE_PROFIT = 0.20;
    static final double MINIMUM_TRAILING = 0.03;
    static final double MAXIMUM_TRAILING = 0.08;
    /** Une vente sur deux solde la position, l'autre en vend la moitié. */
    static final double FULL_SALE_PROBABILITY = 0.5;
    /** Un ordre limite sur trois vaut jusqu'à annulation ; les autres pour la journée. */
    static final double GTC_PROBABILITY = 1.0 / 3;
    /** Un ordre en attente depuis plus de 10 jours rejoués est vieux : le client peut l'annuler. */
    static final int STALE_DAYS = 10;

    private static final int PRICE_SCALE = 10;

    private DemoTrader() {}

    /** Taux de change du moment : 1 {@code from} = x {@code to}, s'il est connu. */
    public interface Rates {
        Optional<BigDecimal> rate(String from, String to);
    }

    public static List<DemoOrder> decide(
            RandomGenerator random,
            DemoProfile profile,
            PortfolioView portfolio,
            List<OpenInstrument> openNow,
            Rates rates) {
        Map<String, OpenInstrument> open = openNow.stream()
                .collect(Collectors.toMap(item -> item.instrument().symbol(), Function.identity()));
        List<PortfolioView.Holding> sellable = portfolio.holdings().stream()
                .filter(holding -> open.containsKey(holding.symbol()))
                .toList();
        if (!sellable.isEmpty() && random.nextDouble() < profile.sellProbability()) {
            PortfolioView.Holding holding = sellable.get(random.nextInt(sellable.size()));
            return sale(random, holding, open.get(holding.symbol())).stream().toList();
        }
        List<OpenInstrument> candidates = openNow.stream()
                .filter(item ->
                        profile.assetClasses().contains(item.instrument().assetClass()))
                .filter(item -> rates.rate(
                                portfolio.currency(), item.instrument().currency())
                        .isPresent())
                .toList();
        if (candidates.isEmpty()) {
            return List.of();
        }
        OpenInstrument chosen = candidates.get(random.nextInt(candidates.size()));
        BigDecimal rate =
                rates.rate(portfolio.currency(), chosen.instrument().currency()).orElseThrow();
        return purchase(random, profile, portfolio, chosen, rate).stream().toList();
    }

    private static Optional<DemoOrder> sale(
            RandomGenerator random, PortfolioView.Holding holding, OpenInstrument open) {
        DemoInstrument instrument = open.instrument();
        BigDecimal half = instrument.wholeLots(holding.quantity().divide(BigDecimal.TWO));
        BigDecimal quantity =
                random.nextDouble() < FULL_SALE_PROBABILITY || half.signum() <= 0 ? holding.quantity() : half;
        // Les ventes : au marché, parfois limite un peu au-dessus du cours
        if (random.nextBoolean()) {
            return Optional.of(new DemoOrder(
                    instrument.symbol(), Side.SELL, Type.MARKET, quantity, null, null, Validity.DAY, null, null, null));
        }
        BigDecimal limit = instrument.onTick(shifted(open.price(), gap(random)));
        return Optional.of(new DemoOrder(
                instrument.symbol(), Side.SELL, Type.LIMIT, quantity, limit, null, validity(random), null, null, null));
    }

    private static Optional<DemoOrder> purchase(
            RandomGenerator random,
            DemoProfile profile,
            PortfolioView portfolio,
            OpenInstrument chosen,
            BigDecimal rate) {
        DemoInstrument instrument = chosen.instrument();
        BigDecimal price = chosen.price();
        double share = between(
                random,
                profile.minimumPositionShare().doubleValue(),
                profile.maximumPositionShare().doubleValue());
        BigDecimal spendable = portfolio.cash().multiply(BigDecimal.ONE.subtract(CASH_KEPT));
        BigDecimal budget = portfolio
                .totalValue()
                .multiply(BigDecimal.valueOf(share))
                .min(spendable)
                .multiply(rate);
        Type type = typeOf(random, profile.orderTypeWeights());
        BigDecimal limit = null;
        BigDecimal stop = null;
        BigDecimal sizingPrice = price;
        switch (type) {
            case MARKET -> {}
            case LIMIT -> {
                limit = instrument.onTick(shifted(price, -gap(random)));
                sizingPrice = limit;
            }
            case STOP -> {
                stop = instrument.onTick(shifted(price, gap(random)));
                sizingPrice = stop;
            }
            case STOP_LIMIT -> {
                double gap = gap(random);
                stop = instrument.onTick(shifted(price, gap));
                limit = instrument.onTick(shifted(price, gap + MINIMUM_GAP));
                sizingPrice = limit;
            }
        }
        BigDecimal quantity = instrument.affordableQuantity(budget, sizingPrice);
        if (quantity.signum() <= 0) {
            return Optional.empty();
        }
        Validity validity = type == Type.MARKET ? Validity.DAY : validity(random);
        if (random.nextDouble() >= profile.protectionProbability()) {
            return Optional.of(new DemoOrder(
                    instrument.symbol(), Side.BUY, type, quantity, limit, stop, validity, null, null, null));
        }
        // Protection de l'achat : un suiveur pour le spéculatif une fois sur deux, sinon stop et objectif
        if (profile == DemoProfile.SPECULATIVE && random.nextBoolean()) {
            BigDecimal trailing = BigDecimal.valueOf(between(random, MINIMUM_TRAILING, MAXIMUM_TRAILING))
                    .setScale(2, RoundingMode.HALF_EVEN);
            return Optional.of(new DemoOrder(
                    instrument.symbol(), Side.BUY, type, quantity, limit, stop, validity, null, null, trailing));
        }
        BigDecimal stopLoss = instrument.onTick(shifted(price, -between(random, MINIMUM_STOP_LOSS, MAXIMUM_STOP_LOSS)));
        BigDecimal takeProfit =
                instrument.onTick(shifted(price, between(random, MINIMUM_TAKE_PROFIT, MAXIMUM_TAKE_PROFIT)));
        return Optional.of(new DemoOrder(
                instrument.symbol(), Side.BUY, type, quantity, limit, stop, validity, stopLoss, takeProfit, null));
    }

    private static Type typeOf(RandomGenerator random, int[] weights) {
        int total = 0;
        for (int weight : weights) {
            total += weight;
        }
        int draw = random.nextInt(total);
        Type[] types = Type.values();
        for (int index = 0; index < weights.length; index++) {
            draw -= weights[index];
            if (draw < 0) {
                return types[index];
            }
        }
        return Type.MARKET;
    }

    private static Validity validity(RandomGenerator random) {
        return random.nextDouble() < GTC_PROBABILITY ? Validity.GTC : Validity.DAY;
    }

    private static double gap(RandomGenerator random) {
        return between(random, MINIMUM_GAP, MAXIMUM_GAP);
    }

    private static double between(RandomGenerator random, double from, double to) {
        return from + random.nextDouble() * (to - from);
    }

    private static BigDecimal shifted(BigDecimal price, double share) {
        return price.multiply(BigDecimal.ONE.add(BigDecimal.valueOf(share)))
                .setScale(PRICE_SCALE, RoundingMode.HALF_EVEN);
    }

    /** Les ordres en attente depuis plus de 10 jours rejoués : le client en annule un sur deux. */
    public static List<UUID> staleOrdersToCancel(
            RandomGenerator random, List<PendingDemoOrder> pending, LocalDate today) {
        List<UUID> cancelled = new ArrayList<>();
        for (PendingDemoOrder order : pending) {
            if (order.placedOn().plusDays(STALE_DAYS).isBefore(today) && random.nextBoolean()) {
                cancelled.add(order.id());
            }
        }
        return cancelled;
    }
}

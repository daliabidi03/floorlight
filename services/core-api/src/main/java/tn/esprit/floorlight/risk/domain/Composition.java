package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;

/**
 * Composition d'un portefeuille dans sa devise de référence : liquidités et positions à leur valeur
 * du moment. Sert à mesurer un ordre avant et après (RSK-01), sans rien enregistrer.
 */
public record Composition(String referenceCurrency, BigDecimal cash, List<Holding> holdings) {

    /** Décimales d'une part (0,123456 = 12,35 % à l'affichage). */
    public static final int SHARE_SCALE = 6;

    public Composition {
        Objects.requireNonNull(referenceCurrency, "referenceCurrency");
        Objects.requireNonNull(cash, "cash");
        holdings = List.copyOf(holdings);
    }

    /**
     * Une position.
     *
     * @param exposureCurrency devise à laquelle elle expose : celle des prix, la devise de base pour
     *     une paire (F-TRD-10)
     */
    public record Holding(
            String symbol, String assetClass, String exposureCurrency, BigDecimal quantity, BigDecimal value) {}

    public BigDecimal totalValue() {
        return holdings.stream().map(Holding::value).reduce(cash, BigDecimal::add);
    }

    /** Part de la valeur engagée sur les marchés : l'exposition (F-RSK-08). */
    public BigDecimal investedShare() {
        return share(holdings.stream());
    }

    public BigDecimal positionWeight(String symbol) {
        return share(holdings.stream().filter(holding -> holding.symbol().equals(symbol)));
    }

    public BigDecimal assetClassWeight(String assetClass) {
        return share(holdings.stream().filter(holding -> holding.assetClass().equals(assetClass)));
    }

    /** Part exposée à une devise étrangère ; les liquidités sont dans la devise du portefeuille. */
    public BigDecimal currencyWeight(String currency) {
        if (currency.equals(referenceCurrency)) {
            return BigDecimal.ZERO;
        }
        return share(
                holdings.stream().filter(holding -> holding.exposureCurrency().equals(currency)));
    }

    private BigDecimal share(Stream<Holding> selected) {
        BigDecimal total = totalValue();
        if (total.signum() == 0) {
            return BigDecimal.ZERO;
        }
        BigDecimal part = selected.map(Holding::value).reduce(BigDecimal.ZERO, BigDecimal::add);
        return part.divide(total, SHARE_SCALE, RoundingMode.HALF_EVEN);
    }

    /**
     * La même composition avec une autre position pour cet instrument (aucune si sa quantité est
     * nulle) et d'autres liquidités : l'état juste avant une exécution (RSK-04).
     */
    public Composition with(Holding replacement, BigDecimal newCash) {
        List<Holding> next = new ArrayList<>(holdings.stream()
                .filter(holding -> !holding.symbol().equals(replacement.symbol()))
                .toList());
        if (replacement.quantity().signum() != 0) {
            next.add(replacement);
        }
        return new Composition(referenceCurrency, newCash, next);
    }

    /**
     * Après un ordre envisagé, au prix du moment, sans les frais : un achat transforme des liquidités
     * en position ; une vente rend des liquidités, en proportion de la quantité vendue.
     */
    public Composition after(TradeIntent trade) {
        List<Holding> next = new ArrayList<>();
        BigDecimal cashAfter = cash;
        boolean isHeld = false;
        for (Holding holding : holdings) {
            if (!holding.symbol().equals(trade.symbol())) {
                next.add(holding);
                continue;
            }
            isHeld = true;
            if (trade.isBuy()) {
                next.add(new Holding(
                        holding.symbol(),
                        holding.assetClass(),
                        holding.exposureCurrency(),
                        holding.quantity().add(trade.quantity()),
                        holding.value().add(trade.amount())));
                cashAfter = cashAfter.subtract(trade.amount());
            } else {
                BigDecimal sold = trade.quantity().min(holding.quantity());
                BigDecimal released = holding.quantity().signum() == 0
                        ? BigDecimal.ZERO
                        : holding.value().multiply(sold).divide(holding.quantity(), 8, RoundingMode.HALF_EVEN);
                BigDecimal remaining = holding.quantity().subtract(sold);
                if (remaining.signum() > 0) {
                    next.add(new Holding(
                            holding.symbol(),
                            holding.assetClass(),
                            holding.exposureCurrency(),
                            remaining,
                            holding.value().subtract(released)));
                }
                cashAfter = cashAfter.add(released);
            }
        }
        if (!isHeld && trade.isBuy()) {
            next.add(new Holding(
                    trade.symbol(), trade.assetClass(), trade.exposureCurrency(), trade.quantity(), trade.amount()));
            cashAfter = cashAfter.subtract(trade.amount());
        }
        return new Composition(referenceCurrency, cashAfter, next);
    }
}

package tn.esprit.floorlight.demo.domain;

import java.math.BigDecimal;
import java.math.MathContext;
import java.util.Map;
import java.util.Optional;

/**
 * Taux de change au dernier prix rejoué des paires (« EURUSD » : 1 EUR = x USD) : paire directe,
 * inverse, ou croisée par le dollar, comme le fait la plateforme (ADR-012 D2). Sert seulement à
 * dimensionner les ordres des clients ; la plateforme convertit elle-même à l'exécution.
 */
public final class ReplayedRates implements DemoTrader.Rates {

    private static final String CROSS = "USD";

    private final Map<String, BigDecimal> latestPrices;

    public ReplayedRates(Map<String, BigDecimal> latestPrices) {
        this.latestPrices = latestPrices;
    }

    @Override
    public Optional<BigDecimal> rate(String from, String to) {
        if (from.equals(to)) {
            return Optional.of(BigDecimal.ONE);
        }
        Optional<BigDecimal> direct = pair(from, to);
        if (direct.isPresent()) {
            return direct;
        }
        return pair(from, CROSS).flatMap(toCross -> pair(CROSS, to).map(toCross::multiply));
    }

    private Optional<BigDecimal> pair(String from, String to) {
        if (from.equals(to)) {
            return Optional.of(BigDecimal.ONE);
        }
        BigDecimal direct = latestPrices.get(from + to);
        if (direct != null) {
            return Optional.of(direct);
        }
        BigDecimal inverse = latestPrices.get(to + from);
        if (inverse != null && inverse.signum() > 0) {
            return Optional.of(BigDecimal.ONE.divide(inverse, MathContext.DECIMAL64));
        }
        return Optional.empty();
    }
}

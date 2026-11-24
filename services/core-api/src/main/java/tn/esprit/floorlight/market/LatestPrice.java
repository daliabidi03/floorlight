package tn.esprit.floorlight.market;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

/**
 * Dernier prix connu d'un instrument et son origine.
 *
 * @param source {@code SIMULATED}, {@code HISTORICAL_REPLAY}, {@code REAL_DELAYED} ou {@code COMPUTED_FROM_CURVE}
 * @param quotedAt instant du prix sur sa place
 */
public record LatestPrice(String symbol, BigDecimal price, BigDecimal previousClose, String source, Instant quotedAt) {

    public LatestPrice {
        Objects.requireNonNull(symbol, "symbol");
        Objects.requireNonNull(price, "price");
        Objects.requireNonNull(source, "source");
    }

    /** Le mode du moteur qui a produit ce prix (ADR-107 D1) ; une source inconnue compte pour Simulé. */
    public PriceMode mode() {
        return PriceMode.ofSource(source).orElse(PriceMode.SIMULATED);
    }
}

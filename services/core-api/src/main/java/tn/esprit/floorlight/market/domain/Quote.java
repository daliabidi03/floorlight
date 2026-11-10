package tn.esprit.floorlight.market.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.Objects;

/**
 * Dernière cotation d'un instrument, publiée par market-engine (ADR-002 D5). Montants exacts en
 * {@link BigDecimal} (CLAUDE.md §9). La séquence augmente à chaque cotation d'un même instrument.
 *
 * <p>{@code generatedAt} est l'heure de publication, qui ordonne les cotations ; {@code quotedAt}
 * est l'instant du prix sur sa place (l'instant rejoué en Rejeu historique, l'heure de la cotation
 * chez le fournisseur en Réel différé, l'heure de publication sinon). {@code feedInterruptedSince},
 * vide d'habitude, dit depuis quand le fournisseur ne répond plus : le prix est alors le dernier vrai
 * cours, gardé tel quel (EXT-56, règle d'or 19).
 */
public record Quote(
        String symbol,
        BigDecimal price,
        BigDecimal previousClose,
        BigDecimal open,
        BigDecimal high,
        BigDecimal low,
        long volume,
        long sequence,
        Instant generatedAt,
        Instant quotedAt,
        QuoteSource source,
        Instant feedInterruptedSince) {

    private static final int RATIO_SCALE = 6;

    /** Une cotation dont le fil répond normalement. */
    public Quote(
            String symbol,
            BigDecimal price,
            BigDecimal previousClose,
            BigDecimal open,
            BigDecimal high,
            BigDecimal low,
            long volume,
            long sequence,
            Instant generatedAt,
            Instant quotedAt,
            QuoteSource source) {
        this(symbol, price, previousClose, open, high, low, volume, sequence, generatedAt, quotedAt, source, null);
    }

    public Quote {
        Objects.requireNonNull(symbol, "symbol");
        Objects.requireNonNull(price, "price");
        Objects.requireNonNull(previousClose, "previousClose");
        Objects.requireNonNull(generatedAt, "generatedAt");
        Objects.requireNonNull(quotedAt, "quotedAt");
        Objects.requireNonNull(source, "source");
    }

    /** Variation depuis la clôture précédente, en unités de prix. */
    public BigDecimal change() {
        return price.subtract(previousClose);
    }

    /** Variation relative (0.0125 = +1,25 %) ; 0 si la clôture précédente est nulle. */
    public BigDecimal changeRatio() {
        if (previousClose.signum() == 0) {
            return BigDecimal.ZERO;
        }
        return change().divide(previousClose, RATIO_SCALE, RoundingMode.HALF_EVEN);
    }

    /**
     * Vrai si cette cotation est plus récente que {@code other} : générée plus tard, ou au même
     * instant avec un numéro plus grand. L'heure prime : si le fil redémarre sans ses dernières
     * cotations (Redis vidé), ses numéros repartent de zéro mais ses heures continuent d'avancer.
     */
    public boolean isNewerThan(Quote other) {
        if (!generatedAt.equals(other.generatedAt)) {
            return generatedAt.isAfter(other.generatedAt);
        }
        return sequence > other.sequence;
    }
}

package tn.esprit.floorlight.demo.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;

/**
 * Une séance réelle d'un instrument, à rejouer : sa bougie journalière (source réelle, jamais
 * synthétique), la clôture de la veille, son ouverture et sa clôture en UTC.
 */
public record ReplayedSession(
        String symbol,
        LocalDate day,
        BigDecimal open,
        BigDecimal high,
        BigDecimal low,
        BigDecimal close,
        long volume,
        BigDecimal previousClose,
        Instant opensAt,
        Instant closesAt) {

    public ReplayedSession {
        Objects.requireNonNull(symbol, "symbol");
        if (!closesAt.isAfter(opensAt)) {
            throw new IllegalArgumentException("Une séance se ferme après son ouverture : " + symbol + " " + day);
        }
    }
}

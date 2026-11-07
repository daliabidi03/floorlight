package tn.esprit.floorlight.trading;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** API du module « Trading » pour le rapport hebdomadaire (EXT-12) : les ordres exécutés. Lecture. */
public interface WeeklyTradingFacts {

    /** Les exécutions de ces instants ({@code end} exclu), de la plus ancienne à la plus récente. */
    List<ExecutedLine> executionsBetween(UUID ownerId, UUID portfolioId, Instant start, Instant end);

    /**
     * Une exécution, dans la devise de cotation de l'instrument.
     *
     * @param isBuy vrai pour un achat
     * @param isAutomatic vrai si une protection l'a déclenchée
     */
    record ExecutedLine(
            Instant executedAt,
            String symbol,
            boolean isBuy,
            BigDecimal quantity,
            BigDecimal price,
            String currency,
            boolean isAutomatic) {}
}

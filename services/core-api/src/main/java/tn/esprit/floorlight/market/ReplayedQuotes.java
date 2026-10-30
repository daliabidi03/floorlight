package tn.esprit.floorlight.market;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Cours historiques réels rejoués pour les clients de démonstration (ADR-017) : ils entrent par
 * la même porte que les cotations de market-engine (cache, ordres en attente, protections),
 * avec la source « Rejeu historique ». N'existe que dans le processus de {@code task seed:demo}.
 */
public interface ReplayedQuotes {

    /**
     * Le prix d'un instrument à l'instant rejoué {@code quotedAt}, avec la séance de sa journée.
     *
     * @param price prix de cet instant, dans la devise de cotation
     */
    void publish(
            String symbol,
            BigDecimal price,
            BigDecimal previousClose,
            BigDecimal open,
            BigDecimal high,
            BigDecimal low,
            long volume,
            Instant quotedAt);
}

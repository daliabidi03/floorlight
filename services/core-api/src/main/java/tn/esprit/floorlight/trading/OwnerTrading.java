package tn.esprit.floorlight.trading;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * API du module « Trading » pour l'Académie (FOR-03) et l'Arène (FOR-06) : les ordres et les
 * protections de portefeuilles donnés, pour corriger les exercices faits dans le simulateur et
 * vérifier les défis. Lecture seule ; les portefeuilles viennent du module « Portefeuilles », qui
 * sait à qui ils appartiennent.
 */
public interface OwnerTrading {

    List<OrderSummary> ordersOf(List<UUID> portfolioIds);

    List<ProtectionSummary> liveProtectionsOf(List<UUID> portfolioIds);

    /** Toutes les protections posées un jour, en place, déclenchées ou retirées (défis de l'Arène). */
    List<ProtectionRecord> protectionsSetOf(List<UUID> portfolioIds);

    /**
     * Un ordre : sens (BUY, SELL), type (MARKET, LIMIT…), statut (PENDING, FILLED…) et, s'il attend,
     * pourquoi (MARKET_CLOSED, LIMIT_NOT_REACHED…).
     */
    record OrderSummary(
            UUID portfolioId,
            String symbol,
            String side,
            String type,
            String status,
            BigDecimal quantity,
            BigDecimal filledQuantity,
            BigDecimal limitPrice,
            String waitReason,
            Instant createdAt,
            // Dernier changement : pour un ordre exécuté, sa dernière exécution
            Instant updatedAt) {}

    /** Une protection en place sur une position : seuils de prix et stop suiveur (fraction : 0,05 pour 5 %). */
    record ProtectionSummary(
            UUID portfolioId,
            String symbol,
            BigDecimal stopLossPrice,
            BigDecimal takeProfitPrice,
            BigDecimal trailingPercent) {}

    /**
     * Une protection posée un jour : quand, et si elle comptait un stop (stop-loss ou stop suiveur),
     * aujourd'hui ou au moment où il l'a déclenchée.
     */
    record ProtectionRecord(UUID portfolioId, String symbol, boolean hasStop, Instant setAt) {}
}

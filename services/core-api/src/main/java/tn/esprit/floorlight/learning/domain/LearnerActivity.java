package tn.esprit.floorlight.learning.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Ce qu'un élève a fait dans le simulateur, lu au moment de la correction d'un exercice (FOR-03) :
 * ses ordres, ses protections en place, ses positions ouvertes et le dernier cours des instruments.
 */
public record LearnerActivity(
        List<OrderFact> orders,
        List<ProtectionFact> protections,
        List<PositionFact> positions,
        Map<String, BigDecimal> lastPrices) {

    public LearnerActivity {
        orders = List.copyOf(orders);
        protections = List.copyOf(protections);
        positions = List.copyOf(positions);
        lastPrices = Map.copyOf(lastPrices);
    }

    /** Un ordre (sens BUY / SELL, type MARKET / LIMIT…, statut PENDING / FILLED…, raison d'attente). */
    public record OrderFact(
            UUID portfolioId,
            String symbol,
            String side,
            String type,
            String status,
            BigDecimal quantity,
            BigDecimal filledQuantity,
            BigDecimal limitPrice,
            String waitReason,
            Instant createdAt) {

        public boolean isExecuted() {
            return "FILLED".equals(status) || "PARTIALLY_FILLED".equals(status);
        }

        public boolean isWaiting() {
            return "PENDING".equals(status);
        }
    }

    /** Une protection en place : seuils de prix, stop suiveur en fraction (0,05 pour 5 %). */
    public record ProtectionFact(
            UUID portfolioId,
            String symbol,
            BigDecimal stopLossPrice,
            BigDecimal takeProfitPrice,
            BigDecimal trailingPercent) {}

    /** Une position ouverte, avec sa classe d'actifs et son prix moyen d'achat. */
    public record PositionFact(
            UUID portfolioId, String symbol, String assetClass, BigDecimal quantity, BigDecimal averagePrice) {}

    /** La position ouverte d'un instrument dans un portefeuille, si elle existe. */
    public Optional<PositionFact> position(UUID portfolioId, String symbol) {
        return positions.stream()
                .filter(position -> position.portfolioId().equals(portfolioId)
                        && position.symbol().equals(symbol))
                .findFirst();
    }
}

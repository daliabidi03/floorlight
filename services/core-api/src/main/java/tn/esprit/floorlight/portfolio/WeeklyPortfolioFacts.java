package tn.esprit.floorlight.portfolio;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * API du module « Portefeuilles » pour le rapport hebdomadaire (EXT-12) : ce qu'un portefeuille a
 * fait pendant une semaine. Lecture seule.
 */
public interface WeeklyPortfolioFacts {

    /** Les portefeuilles personnels déjà ouverts à cet instant : un concours a son classement. */
    List<UUID> personalPortfoliosOpenedBefore(Instant moment);

    /** Vide pour un portefeuille de concours, ou qui n'était pas encore ouvert à la fin de la semaine. */
    Optional<PortfolioWeek> weekOf(UUID portfolioId, LocalDate firstDay, LocalDate lastDay);

    /**
     * Montants dans la devise du portefeuille. La valeur et les positions sont celles du moment où
     * le rapport est produit ; les valeurs de la semaine viennent de la courbe de performance.
     *
     * @param openingValue valeur à la dernière séance avant la semaine
     * @param closingValue valeur à la dernière séance de la semaine
     * @param weekReturn rendement simple de la semaine ; vide sans valeur de départ
     * @param benchmarkReturn rendement de l'indice de référence sur les mêmes séances
     * @param feesPaid frais du journal pendant la semaine
     */
    record PortfolioWeek(
            UUID portfolioId,
            UUID ownerId,
            String name,
            String referenceCurrency,
            BigDecimal cash,
            BigDecimal totalValue,
            boolean isValuationComplete,
            Optional<Double> openingValue,
            Optional<Double> closingValue,
            Optional<Double> weekReturn,
            String benchmarkName,
            Optional<Double> benchmarkReturn,
            BigDecimal feesPaid,
            String marketMode,
            boolean hasSyntheticHistory,
            List<PositionLine> positions) {

        public PortfolioWeek {
            positions = List.copyOf(positions);
        }
    }

    /** Une position ouverte ; sans cours ou sans taux, sa valeur manque. */
    record PositionLine(
            String symbol,
            BigDecimal quantity,
            String currency,
            Optional<BigDecimal> marketValue,
            Optional<BigDecimal> unrealizedPnl) {}
}

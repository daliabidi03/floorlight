package tn.esprit.floorlight.risk;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** API du module « Risque » pour le rapport hebdomadaire (EXT-12) : risque et alertes. Lecture. */
public interface WeeklyRiskFacts {

    RiskWeek weekOf(UUID ownerId, UUID portfolioId, Instant start, Instant end);

    /**
     * Le risque au moment du rapport, et les alertes de la semaine.
     *
     * @param status {@code COMPLETE}, {@code NO_POSITION} ou {@code HISTORY_TOO_SHORT}
     * @param historicalVar perte en valeur positive, VaR historique à 95 % et à 1 jour
     * @param annualizedVolatility volatilité annualisée
     * @param maxDrawdown pire baisse sur la période de mesure, en valeur positive
     * @param hasSyntheticHistory une partie de l'historique est synthétique
     */
    record RiskWeek(
            String status,
            Optional<Double> historicalVar,
            Optional<Double> annualizedVolatility,
            Optional<Double> maxDrawdown,
            boolean hasSyntheticHistory,
            List<AlertLine> alerts) {

        public RiskWeek {
            alerts = List.copyOf(alerts);
        }
    }

    /** Une alerte ouverte pendant la semaine, ou encore ouverte à sa fin. */
    record AlertLine(Instant openedAt, String message, boolean isStillOpen) {}
}

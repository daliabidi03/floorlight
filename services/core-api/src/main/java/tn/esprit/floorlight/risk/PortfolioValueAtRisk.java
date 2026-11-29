package tn.esprit.floorlight.risk;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

/**
 * La VaR historique d'un portefeuille (Command Center, EXT-243, B.3), lue sur le même rapport de
 * risque que la page Risque : nombre positif = perte, avec son niveau de confiance et son horizon
 * (CLAUDE.md §9). Vide sans position ou sans historique assez long.
 */
public interface PortfolioValueAtRisk {

    Optional<ValueAtRisk> historicalOf(UUID ownerId, UUID portfolioId);

    /**
     * @param amount perte dans la devise de référence du portefeuille
     * @param ratio part de la valeur du portefeuille
     */
    record ValueAtRisk(
            double confidence,
            int horizonDays,
            double amount,
            double ratio,
            Optional<LocalDate> lastDay,
            String marketMode,
            boolean hasSyntheticHistory) {}
}

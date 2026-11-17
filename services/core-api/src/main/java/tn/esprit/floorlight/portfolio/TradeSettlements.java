package tn.esprit.floorlight.portfolio;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * API du module « Portefeuilles » pour l'export détaillé de l'historique (EXT-147) : ce que chaque
 * exécution a fait au portefeuille, lu dans son journal en ajout seul. Lecture.
 */
public interface TradeSettlements {

    /** Les règlements des exécutions données, pour les portefeuilles de ce propriétaire seulement. */
    Map<UUID, Settlement> of(UUID ownerId, Collection<UUID> executionIds);

    /**
     * Le règlement d'une exécution, dans la devise du portefeuille.
     *
     * @param cashMovement achat ou vente : négatif = sortie de liquidités, frais non compris
     * @param fee frais de courtage convertis, positifs (zéro sans frais)
     * @param exchangeRate 1 unité de la devise de l'instrument = ce nombre d'unités du portefeuille
     * @param exchangeRateSource {@code SIMULATED}, {@code HISTORICAL_REPLAY} ou {@code REAL_DELAYED} ; vide pour une même devise
     * @param positionAfter quantité détenue après l'exécution, depuis la dernière remise à zéro
     */
    record Settlement(
            String portfolioName,
            String referenceCurrency,
            BigDecimal cashMovement,
            BigDecimal fee,
            Optional<BigDecimal> exchangeRate,
            Optional<String> exchangeRateSource,
            BigDecimal cashAfter,
            Optional<BigDecimal> realizedPnl,
            BigDecimal positionAfter) {}
}

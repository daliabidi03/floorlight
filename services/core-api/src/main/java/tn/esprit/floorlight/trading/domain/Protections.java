package tn.esprit.floorlight.trading.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Les protections des positions (port ; implémentation JPA dans {@code infrastructure}). */
public interface Protections {

    Protection save(Protection protection);

    /**
     * Enregistre tout de suite, sans attendre la fin de la transaction : une protection remplacée
     * doit être close en base avant que la nouvelle y soit écrite (une seule vivante par instrument,
     * index {@code protections_live_idx}).
     */
    Protection saveAndFlush(Protection protection);

    Optional<Protection> findById(UUID id);

    /** La protection vivante (en attente ou active) d'un instrument dans un portefeuille. */
    Optional<Protection> findLive(UUID portfolioId, String symbol);

    List<Protection> findLiveByPortfolio(UUID portfolioId);

    /** Toutes les protections d'un portefeuille, quel que soit leur statut, de la plus ancienne à la plus récente. */
    List<Protection> findByPortfolio(UUID portfolioId);

    List<UUID> findActiveIdsBySymbol(String symbol);

    List<String> findActiveSymbols();

    List<Protection> findWaitingForOrder(UUID orderId);
}

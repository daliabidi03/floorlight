package tn.esprit.floorlight.risk.domain;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Alertes de risque enregistrées (port du domaine, réalisé par JPA). */
public interface RiskAlerts {

    RiskAlert save(RiskAlert alert);

    Optional<RiskAlert> findById(UUID id);

    List<RiskAlert> findOpen(UUID portfolioId);

    /** Toutes les alertes ouvertes, tous portefeuilles confondus (veille du marché). */
    List<RiskAlert> findAllOpen();

    /** Ouvertes d'abord, puis refermées ouvertes après {@code since} ; les plus récentes d'abord. */
    List<RiskAlert> findListed(UUID portfolioId, Instant since, int limit);

    /** Accusé de lecture, sans toucher au reste de l'alerte ; 0 si elle n'existe pas pour ce propriétaire. */
    int acknowledge(UUID alertId, UUID portfolioId, UUID ownerId, Instant now);
}

package tn.esprit.floorlight.risk.domain;

import java.util.UUID;

/** Prévient le propriétaire d'un portefeuille, en temps réel, de ce qui change dans son risque. */
public interface RiskNotifier {

    /** La mesure avant / après d'une exécution est prête (ADR-012 D16). */
    void reviewReady(UUID ownerId, UUID portfolioId);

    /**
     * Des alertes se sont ouvertes, aggravées ou refermées ; {@code newAlerts} : combien se sont
     * ouvertes ou ont franchi le seuil de blocage (D17, D21).
     */
    void alertsChanged(UUID ownerId, UUID portfolioId, int newAlerts);
}

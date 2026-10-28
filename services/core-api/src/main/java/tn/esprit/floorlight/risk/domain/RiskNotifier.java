package tn.esprit.floorlight.risk.domain;

import java.util.UUID;

/** Prévient le propriétaire d'un portefeuille, en temps réel, qu'une mesure de risque est prête. */
public interface RiskNotifier {

    void reviewReady(UUID ownerId, UUID portfolioId);
}

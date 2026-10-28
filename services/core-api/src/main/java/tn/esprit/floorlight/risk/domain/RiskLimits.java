package tn.esprit.floorlight.risk.domain;

import java.util.List;
import java.util.UUID;

/** Limites de risque enregistrées, par portefeuille. */
public interface RiskLimits {

    List<RiskLimit> findByPortfolio(UUID portfolioId);

    /** Remplace toutes les limites du portefeuille, dans la transaction en cours. */
    void replace(UUID portfolioId, List<RiskLimit> limits);
}

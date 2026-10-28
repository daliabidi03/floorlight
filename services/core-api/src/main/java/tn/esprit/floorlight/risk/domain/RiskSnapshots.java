package tn.esprit.floorlight.risk.domain;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Effets des exécutions sur le risque, en ajout seul. */
public interface RiskSnapshots {

    RiskSnapshot save(RiskSnapshot snapshot);

    boolean existsByExecutionId(UUID executionId);

    /** Les plus récents d'abord, exécutés après `since`. */
    List<RiskSnapshot> findRecent(UUID portfolioId, Instant since, int limit);
}

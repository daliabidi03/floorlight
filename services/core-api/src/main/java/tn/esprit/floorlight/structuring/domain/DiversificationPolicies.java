package tn.esprit.floorlight.structuring.domain;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Les politiques de diversification enregistrées. */
public interface DiversificationPolicies {

    void insert(DiversificationPolicy policy);

    void review(DiversificationPolicy policy, UUID reviewerId, Instant at);

    Optional<DiversificationPolicy> find(UUID id);

    List<DiversificationPolicy> all();
}

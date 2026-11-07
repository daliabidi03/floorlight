package tn.esprit.floorlight.trading.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Les stratégies en direct et leurs décisions (port ; implémentation JPA dans {@code infrastructure}). */
public interface LiveStrategies {

    LiveStrategy save(LiveStrategy strategy);

    Optional<LiveStrategy> findById(UUID id);

    List<LiveStrategy> findByOwner(UUID ownerId);

    List<LiveStrategy> findRunning();

    LiveDecision append(LiveDecision decision);

    /** Du plus ancien au plus récent. */
    List<LiveDecision> decisionsOf(UUID strategyId);
}

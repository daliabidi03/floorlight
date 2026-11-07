package tn.esprit.floorlight.trading.infrastructure;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.floorlight.trading.domain.LiveStrategy;
import tn.esprit.floorlight.trading.domain.LiveStrategyStatus;

interface LiveStrategyRows extends JpaRepository<LiveStrategy, UUID> {

    List<LiveStrategy> findByOwnerIdOrderByStartedAtDesc(UUID ownerId);

    List<LiveStrategy> findByStatus(LiveStrategyStatus status);
}

package tn.esprit.floorlight.trading.infrastructure;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.floorlight.trading.domain.LiveDecision;

interface LiveDecisionRows extends JpaRepository<LiveDecision, UUID> {

    List<LiveDecision> findByStrategyIdOrderByCloseDayAsc(UUID strategyId);
}

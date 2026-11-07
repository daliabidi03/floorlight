package tn.esprit.floorlight.trading.infrastructure;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.trading.domain.LiveDecision;
import tn.esprit.floorlight.trading.domain.LiveStrategies;
import tn.esprit.floorlight.trading.domain.LiveStrategy;
import tn.esprit.floorlight.trading.domain.LiveStrategyStatus;

@Repository
class SpringDataLiveStrategies implements LiveStrategies {

    private final LiveStrategyRows strategies;
    private final LiveDecisionRows decisions;

    SpringDataLiveStrategies(LiveStrategyRows strategies, LiveDecisionRows decisions) {
        this.strategies = strategies;
        this.decisions = decisions;
    }

    @Override
    public LiveStrategy save(LiveStrategy strategy) {
        return strategies.saveAndFlush(strategy);
    }

    @Override
    public Optional<LiveStrategy> findById(UUID id) {
        return strategies.findById(id);
    }

    @Override
    public List<LiveStrategy> findByOwner(UUID ownerId) {
        return strategies.findByOwnerIdOrderByStartedAtDesc(ownerId);
    }

    @Override
    public List<LiveStrategy> findRunning() {
        return strategies.findByStatus(LiveStrategyStatus.RUNNING);
    }

    @Override
    public LiveDecision append(LiveDecision decision) {
        return decisions.saveAndFlush(decision);
    }

    @Override
    public List<LiveDecision> decisionsOf(UUID strategyId) {
        return decisions.findByStrategyIdOrderByCloseDayAsc(strategyId);
    }
}

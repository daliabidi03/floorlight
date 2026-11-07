package tn.esprit.floorlight.support;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import tn.esprit.floorlight.trading.domain.LiveLedger;
import tn.esprit.floorlight.trading.domain.LiveStrategyEngine;

/** Les décisions des tests : market-engine (et ses règles, testées de son côté) ne tourne pas. */
public class ScriptedLiveStrategyEngine implements LiveStrategyEngine {

    private final AtomicReference<LiveAnswer> nextAnswer = new AtomicReference<>();
    private final AtomicReference<SamePeriodBacktest> nextReplay = new AtomicReference<>();
    private final AtomicReference<LiveLedger> lastLedger = new AtomicReference<>();
    private volatile boolean isUnavailable;

    @Override
    public Optional<BacktestedStrategy> backtested(UUID ownerId, UUID backtestId, String strategyKey) {
        return "absente".equals(strategyKey)
                ? Optional.empty()
                : Optional.of(new BacktestedStrategy("Momentum", "AAPL", "USD", "{\"entry\":[]}"));
    }

    @Override
    public LiveAnswer decide(String symbol, String rules, LiveLedger ledger) {
        if (isUnavailable) {
            throw new LiveEngineUnavailable("panne simulée", null);
        }
        lastLedger.set(ledger);
        return nextAnswer.get();
    }

    @Override
    public Optional<SamePeriodBacktest> replay(String symbol, String rules, LocalDate firstDay, BigDecimal capital) {
        return Optional.ofNullable(nextReplay.get());
    }

    public void thenAnswer(LiveAnswer answer) {
        nextAnswer.set(answer);
    }

    public void thenReplay(SamePeriodBacktest replay) {
        nextReplay.set(replay);
    }

    public LiveLedger lastLedger() {
        return lastLedger.get();
    }

    public void setUnavailable(boolean isUnavailable) {
        this.isUnavailable = isUnavailable;
    }

    public void reset() {
        nextAnswer.set(null);
        nextReplay.set(null);
        lastLedger.set(null);
        isUnavailable = false;
    }
}

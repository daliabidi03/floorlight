package tn.esprit.floorlight.support;

import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CopyOnWriteArrayList;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.BacktestPreview;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.StressPreview;
import tn.esprit.floorlight.commandcenter.domain.MarketPulse;
import tn.esprit.floorlight.commandcenter.domain.RadarEvent.AnomalyFacts;
import tn.esprit.floorlight.commandcenter.domain.RadarEvent.NewsFacts;
import tn.esprit.floorlight.commandcenter.domain.RelayedReadings;

/**
 * Les lectures du Command Center chez market-engine, ai-service et risk-lab, scriptées : aucun
 * service ne tourne pendant ces tests. Chaque appel note le jeton reçu ; un service peut être mis
 * en panne.
 */
public class ScriptedRelayedReadings implements RelayedReadings {

    private final List<String> receivedTokens = new CopyOnWriteArrayList<>();
    private volatile Optional<MarketPulse> pulse = Optional.empty();
    private volatile Optional<BacktestPreview> backtest = Optional.empty();
    private volatile Optional<StressPreview> publishedStress = Optional.empty();
    private volatile List<AnomalyFacts> anomalies = List.of();
    private volatile boolean isMarketEngineDown;
    private volatile Duration aiServiceDelay = Duration.ZERO;

    public void reset() {
        receivedTokens.clear();
        pulse = Optional.empty();
        backtest = Optional.empty();
        publishedStress = Optional.empty();
        anomalies = List.of();
        isMarketEngineDown = false;
        aiServiceDelay = Duration.ZERO;
    }

    public void willAnswerPulse(MarketPulse marketPulse) {
        pulse = Optional.of(marketPulse);
    }

    public void willAnswerBacktest(BacktestPreview preview) {
        backtest = Optional.of(preview);
    }

    public void willAnswerPublishedStressTest(StressPreview preview) {
        publishedStress = Optional.of(preview);
    }

    public void willAnswerAnomaly(LocalDate day, double zScore) {
        anomalies =
                List.of(new AnomalyFacts(day, Optional.of(zScore), Optional.of("Rendement à plus de 3 écarts types.")));
    }

    public void marketEngineIsDown() {
        isMarketEngineDown = true;
    }

    /** ai-service accepte la connexion mais ne répond qu'au bout de {@code delay} (relecture n° 2). */
    public void aiServiceAnswersAfter(Duration delay) {
        aiServiceDelay = delay;
    }

    public List<String> receivedTokens() {
        return new ArrayList<>(receivedTokens);
    }

    @Override
    public Optional<MarketPulse> marketPulse(UserToken token) {
        receivedTokens.add(token.value());
        if (isMarketEngineDown) {
            throw new IllegalStateException("market-engine arrêté");
        }
        return pulse;
    }

    @Override
    public Optional<BacktestPreview> latestBacktest(UserToken token) {
        receivedTokens.add(token.value());
        return backtest;
    }

    @Override
    public AiAnalyses latestAiAnalyses(UserToken token) {
        receivedTokens.add(token.value());
        try {
            Thread.sleep(aiServiceDelay);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
        }
        return new AiAnalyses(Optional.empty(), Optional.empty());
    }

    @Override
    public List<AnomalyFacts> anomaliesOf(UserToken token, String symbol) {
        receivedTokens.add(token.value());
        return anomalies;
    }

    @Override
    public Optional<NewsFacts> latestNewsOf(UserToken token, String symbol) {
        receivedTokens.add(token.value());
        return Optional.empty();
    }

    @Override
    public Optional<StressPreview> latestOwnStressTest(UserToken token) {
        receivedTokens.add(token.value());
        return Optional.empty();
    }

    @Override
    public Optional<StressPreview> latestPublishedStressTest(UserToken token) {
        receivedTokens.add(token.value());
        return publishedStress;
    }
}

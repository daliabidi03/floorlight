package tn.esprit.floorlight.commandcenter.domain;

import java.util.List;
import java.util.Optional;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.AgentPreview;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.BacktestPreview;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.PredictionPreview;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.StressPreview;
import tn.esprit.floorlight.commandcenter.domain.RadarEvent.AnomalyFacts;
import tn.esprit.floorlight.commandcenter.domain.RadarEvent.NewsFacts;

/**
 * Ce que le Command Center lit chez market-engine, ai-service et risk-lab, par leurs routes
 * publiques et avec le jeton de l'utilisateur : chaque service applique ses propres droits. Un
 * refus ou une absence donne une lecture vide ; une panne lève une exception, que le service du
 * Command Center change en zone vide (jamais une erreur de tout l'écran) et ne garde pas en cache.
 */
public interface RelayedReadings {

    Optional<MarketPulse> marketPulse(UserToken token);

    Optional<BacktestPreview> latestBacktest(UserToken token);

    AiAnalyses latestAiAnalyses(UserToken token);

    /** Les séances inhabituelles d'un actif, de la plus récente à la plus ancienne. */
    List<AnomalyFacts> anomaliesOf(UserToken token, String symbol);

    /** La dernière actualité d'un actif analysée par ai-service, et son ton. */
    Optional<NewsFacts> latestNewsOf(UserToken token, String symbol);

    /** Le dernier de ses stress tests ; vide s'il n'en lance pas. */
    Optional<StressPreview> latestOwnStressTest(UserToken token);

    Optional<StressPreview> latestPublishedStressTest(UserToken token);

    record AiAnalyses(Optional<PredictionPreview> prediction, Optional<AgentPreview> agent) {}

    /** Le jeton d'accès de l'utilisateur : passé tel quel, jamais écrit dans un journal. */
    record UserToken(String value) {
        @Override
        public String toString() {
            return "UserToken[masqué]";
        }
    }
}

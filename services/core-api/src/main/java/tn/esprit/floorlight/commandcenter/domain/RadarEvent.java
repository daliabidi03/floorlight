package tn.esprit.floorlight.commandcenter.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;

/**
 * Un événement du Radar (EXT-243, B.4) : ce qui s'est passé, sur quel actif ou quel marché, et les
 * données qui disent pourquoi c'est important. Les phrases sont écrites par l'écran, par règles, à
 * partir de ces données ; l'importance (F-DSH-01) les trie. Un seul des détails est présent : celui
 * de son type.
 *
 * @param subject le symbole, la zone de l'agenda, ou {@code PORTFOLIO}
 * @param isHeld l'actif est dans le portefeuille affiché
 */
public record RadarEvent(
        RadarKind kind,
        int importance,
        String subject,
        boolean isHeld,
        Optional<MoveFacts> move,
        Optional<AnomalyFacts> anomaly,
        Optional<RiskFacts> risk,
        Optional<NewsFacts> news,
        Optional<AgendaFacts> agenda) {

    /** @param relativeVolume activité relative (F-MKT-22) ; vide sans volume publié */
    public record MoveFacts(String name, LocalDate day, double changeRatio, Optional<Double> relativeVolume) {}

    /** @param sentence la phrase d'ai-service qui dit en quoi la séance est inhabituelle */
    public record AnomalyFacts(LocalDate day, Optional<Double> zScore, Optional<String> sentence) {}

    /**
     * @param trigger {@code LIMIT}, {@code STOP_LOSS}, {@code TAKE_PROFIT}, ou {@code RISK_ALERTS}
     * @param distanceRatio écart au seuil, en part du dernier cours (F-DSH-02)
     * @param alertCount pour {@code RISK_ALERTS} : les alertes de risque ouvertes
     */
    public record RiskFacts(
            String trigger,
            Optional<String> side,
            Optional<BigDecimal> quantity,
            Optional<BigDecimal> triggerPrice,
            Optional<BigDecimal> lastPrice,
            Optional<Double> distanceRatio,
            Optional<String> currency,
            Optional<Integer> alertCount) {}

    /** @param tone {@code positive}, {@code neutral} ou {@code negative} (FinBERT, ai-service) */
    public record NewsFacts(String title, String publisher, Instant publishedAt, String tone, Optional<String> link) {}

    public record AgendaFacts(String title, String zone, String category, LocalDate day, Optional<Instant> startsAt) {}

    /** Une des plus fortes variations du jour, avec son activité relative. */
    public static RadarEvent move(String symbol, boolean isHeld, MoveFacts facts) {
        return new RadarEvent(
                RadarKind.MOVE,
                RadarRanking.moveImportance(facts.changeRatio(), facts.relativeVolume(), isHeld),
                symbol,
                isHeld,
                Optional.of(facts),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty());
    }

    /** Une séance inhabituelle repérée par ai-service, sur un actif détenu. */
    public static RadarEvent anomaly(String symbol, AnomalyFacts facts) {
        return new RadarEvent(
                RadarKind.ANOMALY,
                RadarRanking.anomalyImportance(true),
                symbol,
                true,
                Optional.empty(),
                Optional.of(facts),
                Optional.empty(),
                Optional.empty(),
                Optional.empty());
    }

    /** Un ordre à cours limité ou une protection près de son seuil (F-DSH-02). */
    public static RadarEvent nearTrigger(TriggerProximity.NearTrigger near, String currency) {
        RiskFacts facts = new RiskFacts(
                near.trigger().name(),
                near.side(),
                near.quantity(),
                Optional.of(near.triggerPrice()),
                Optional.of(near.lastPrice()),
                Optional.of(near.distanceRatio()),
                Optional.of(currency),
                Optional.empty());
        return risk(near.symbol(), RadarRanking.riskImportance(near.distanceRatio()), facts);
    }

    /** Des alertes de risque ouvertes sur les portefeuilles de l'apprenant. */
    public static RadarEvent riskAlerts(int count) {
        RiskFacts facts = new RiskFacts(
                "RISK_ALERTS",
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.of(count));
        return risk("PORTFOLIO", RadarRanking.RISK_ALERTS_IMPORTANCE, facts);
    }

    private static RadarEvent risk(String subject, int importance, RiskFacts facts) {
        return new RadarEvent(
                RadarKind.RISK,
                importance,
                subject,
                true,
                Optional.empty(),
                Optional.empty(),
                Optional.of(facts),
                Optional.empty(),
                Optional.empty());
    }

    /** La dernière actualité d'un actif détenu, et son ton. */
    public static RadarEvent news(String symbol, NewsFacts facts) {
        return new RadarEvent(
                RadarKind.NEWS,
                RadarRanking.newsImportance(facts.tone(), true),
                symbol,
                true,
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.of(facts),
                Optional.empty());
    }

    /** Une prochaine publication de l'agenda économique officiel. */
    public static RadarEvent agenda(MarketPulse.AgendaEvent event, LocalDate today) {
        AgendaFacts facts =
                new AgendaFacts(event.title(), event.zone(), event.category(), event.day(), event.startsAt());
        return new RadarEvent(
                RadarKind.AGENDA,
                RadarRanking.agendaImportance(event.day(), today),
                event.zone(),
                false,
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.of(facts));
    }
}

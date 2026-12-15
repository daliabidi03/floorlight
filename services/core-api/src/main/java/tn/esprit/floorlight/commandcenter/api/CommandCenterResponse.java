package tn.esprit.floorlight.commandcenter.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.commandcenter.domain.CommandCenter;
import tn.esprit.floorlight.commandcenter.domain.Intelligence;
import tn.esprit.floorlight.commandcenter.domain.MarketPulse;
import tn.esprit.floorlight.commandcenter.domain.NextStep;
import tn.esprit.floorlight.commandcenter.domain.PositionGlance;
import tn.esprit.floorlight.commandcenter.domain.RadarEvent;

/**
 * Le Command Center en une lecture (EXT-243, B.7) : chaque champ est toujours présent ; une zone
 * vide (service en panne, rien encore, rôle qui ne la lit pas) vaut {@code null} ou une liste vide.
 */
@Schema(description = "Le tableau de bord d'un coup d'œil : marchés, position, Radar, prochaine étape, intelligence")
record CommandCenterResponse(
        Instant generatedAt,

        @Schema(
                types = {"object", "null"},
                description = "Calculé par market-engine ; null s'il ne répond pas")
        PulseResponse pulse,

        @Schema(
                types = {"object", "null"},
                description = "Null pour un rôle sans portefeuille")
        PositionZoneResponse position,

        @Schema(description = "Cinq événements au plus, du plus au moins important (F-DSH-01)")
        List<RadarEventResponse> radar,

        @Schema(description = "Étapes dans l'ordre (F-DSH-03) ; l'écran garde les cinq premières qu'il peut ouvrir")
        List<NextStepResponse> nextSteps,

        IntelligenceResponse intelligence) {

    static CommandCenterResponse from(CommandCenter center) {
        return new CommandCenterResponse(
                center.generatedAt(),
                center.pulse().map(PulseResponse::from).orElse(null),
                center.position().map(PositionZoneResponse::from).orElse(null),
                center.radar().stream().map(RadarEventResponse::from).toList(),
                center.nextSteps().stream().map(NextStepResponse::from).toList(),
                IntelligenceResponse.from(center.intelligence()));
    }

    // --- Pouls des marchés ----------------------------------------------------------------------

    record PulseResponse(
            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant measuredAt,

            @Schema(description = "Mode du moteur : REAL_DELAYED, SIMULATED ou HISTORICAL_REPLAY")
            String marketMode,

            @Schema(
                    types = {"object", "null"},
                    description = "Régime calculé (F-MKT-26) ; null sans mesure")
            RegimeResponse regime,

            BreadthResponse breadth,
            @Schema(types = {"object", "null"}) BenchmarkVolatilityResponse benchmarkVolatility,
            int instrumentsFollowed,
            List<PulseIndexResponse> indices,
            List<MoverResponse> movers,
            List<AgendaEventResponse> agenda,
            List<SourceResponse> agendaSources) {

        static PulseResponse from(MarketPulse pulse) {
            return new PulseResponse(
                    pulse.measuredAt().orElse(null),
                    pulse.marketMode(),
                    pulse.regime().map(RegimeResponse::from).orElse(null),
                    BreadthResponse.from(pulse.breadth()),
                    pulse.benchmarkVolatility()
                            .map(BenchmarkVolatilityResponse::from)
                            .orElse(null),
                    pulse.instrumentsFollowed(),
                    pulse.indices().stream().map(PulseIndexResponse::from).toList(),
                    pulse.movers().stream().map(MoverResponse::from).toList(),
                    pulse.agenda().stream().map(AgendaEventResponse::from).toList(),
                    pulse.agendaSources().stream().map(SourceResponse::from).toList());
        }
    }

    record RegimeResponse(
            @Schema(description = "RISING, FALLING ou NEUTRAL")
            String direction,

            @Schema(
                    types = {"string", "null"},
                    description = "MODERATE ou STRONG ; null pour un régime neutre")
            String strength,

            @Schema(
                    types = {"string", "null"},
                    description = "LOW, NORMAL ou HIGH")
            String volatilityLevel,

            int score,
            @Schema(types = {"number", "null"}) Double advancingShare,
            @Schema(types = {"number", "null"}) Double indexTrend,
            @Schema(types = {"number", "null"}) Double volatility,
            List<String> trendSymbols,
            int sessions) {

        static RegimeResponse from(MarketPulse.Regime regime) {
            return new RegimeResponse(
                    regime.direction(),
                    regime.strength().orElse(null),
                    regime.volatilityLevel().orElse(null),
                    regime.score(),
                    regime.advancingShare().orElse(null),
                    regime.indexTrend().orElse(null),
                    regime.volatility().orElse(null),
                    regime.trendSymbols(),
                    regime.sessions());
        }
    }

    record BreadthResponse(
            int advancing,
            int declining,
            int unchanged,
            @Schema(types = {"number", "null"}) Double advancingShare) {

        static BreadthResponse from(MarketPulse.Breadth breadth) {
            return new BreadthResponse(
                    breadth.advancing(),
                    breadth.declining(),
                    breadth.unchanged(),
                    breadth.advancingShare().orElse(null));
        }
    }

    record BenchmarkVolatilityResponse(
            String symbol, String name, double value, LocalDate lastDay, int sessions, boolean hasSyntheticHistory) {

        static BenchmarkVolatilityResponse from(MarketPulse.BenchmarkVolatility volatility) {
            return new BenchmarkVolatilityResponse(
                    volatility.symbol(),
                    volatility.name(),
                    volatility.value(),
                    volatility.lastDay(),
                    volatility.sessions(),
                    volatility.hasSyntheticHistory());
        }
    }

    record PulseIndexResponse(MoverResponse item, List<CloseResponse> closes) {

        static PulseIndexResponse from(MarketPulse.PulseIndex index) {
            return new PulseIndexResponse(
                    MoverResponse.from(index.item()),
                    index.closes().stream()
                            .map(close -> new CloseResponse(close.day(), close.close()))
                            .toList());
        }
    }

    record CloseResponse(LocalDate day, double close) {}

    record MoverResponse(
            String symbol,
            String name,
            @Schema(types = {"string", "null"}) String assetClass,
            @Schema(types = {"string", "null"}) String marketCode,
            String unit,

            @Schema(
                    types = {"string", "null"},
                    description = "Fournisseur ; null pour un cours simulé")
            String provider,

            @Schema(types = {"string", "null"}) String providerName,
            @Schema(types = {"number", "null"}) Double lastValue,

            @Schema(
                    types = {"string", "null"},
                    format = "date")
            LocalDate lastDay,

            @Schema(
                    types = {"number", "null"},
                    description = "Variation simple du jour (F-MKT-19)")
            Double changeRatio,

            @Schema(
                    types = {"number", "null"},
                    description = "Activité relative (F-MKT-22)")
            Double relativeVolume,

            boolean hasSyntheticHistory,
            List<SourceResponse> sources) {

        static MoverResponse from(MarketPulse.Mover mover) {
            return new MoverResponse(
                    mover.symbol(),
                    mover.name(),
                    mover.assetClass().orElse(null),
                    mover.marketCode().orElse(null),
                    mover.unit(),
                    mover.provider().orElse(null),
                    mover.providerName().orElse(null),
                    mover.lastValue().orElse(null),
                    mover.lastDay().orElse(null),
                    mover.changeRatio().orElse(null),
                    mover.relativeVolume().orElse(null),
                    mover.hasSyntheticHistory(),
                    mover.sources().stream().map(SourceResponse::from).toList());
        }
    }

    record AgendaEventResponse(
            String source,
            String zone,
            String category,
            String title,
            LocalDate day,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant startsAt,

            boolean isTentative) {

        static AgendaEventResponse from(MarketPulse.AgendaEvent event) {
            return new AgendaEventResponse(
                    event.source(),
                    event.zone(),
                    event.category(),
                    event.title(),
                    event.day(),
                    event.startsAt().orElse(null),
                    event.isTentative());
        }
    }

    record SourceResponse(
            String code,
            String name,
            @Schema(types = {"string", "null"}) String url,
            String licence,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant retrievedAt) {

        static SourceResponse from(MarketPulse.Source source) {
            return new SourceResponse(
                    source.code(),
                    source.name(),
                    source.url().orElse(null),
                    source.licence(),
                    source.retrievedAt().orElse(null));
        }
    }

    // --- Votre position ---------------------------------------------------------------------

    record PositionZoneResponse(
            List<PortfolioChoiceResponse> portfolios,

            @Schema(
                    types = {"object", "null"},
                    description = "Null sans portefeuille")
            ActivePortfolioResponse active) {

        static PositionZoneResponse from(PositionGlance glance) {
            return new PositionZoneResponse(
                    glance.portfolios().stream()
                            .map(PortfolioChoiceResponse::from)
                            .toList(),
                    glance.active().map(ActivePortfolioResponse::from).orElse(null));
        }
    }

    record PortfolioChoiceResponse(UUID id, String name, String referenceCurrency, String kind) {

        static PortfolioChoiceResponse from(PositionGlance.PortfolioChoice choice) {
            return new PortfolioChoiceResponse(choice.id(), choice.name(), choice.referenceCurrency(), choice.kind());
        }
    }

    record ActivePortfolioResponse(
            PortfolioChoiceResponse portfolio,

            @Schema(description = "Montant décimal en texte, dans la devise du portefeuille")
            String totalValue,

            String cash,
            String initialCapital,
            String investedValue,
            boolean isValuationComplete,
            int positionCount,
            int assetClassCount,
            List<ExposureShareResponse> exposure,

            @Schema(
                    types = {"object", "null"},
                    description = "Variation du jour (F-PRF-02)")
            DayChangeResponse dayChange,

            List<CurvePointResponse> curve,
            @Schema(types = {"string", "null"}) String benchmarkSymbol,
            @Schema(types = {"string", "null"}) String benchmarkName,
            List<CurvePointResponse> benchmarkCurve,

            @Schema(
                    types = {"object", "null"},
                    description = "VaR historique, positive = perte")
            ValueAtRiskResponse valueAtRisk,

            String marketMode,
            boolean hasSyntheticHistory) {

        static ActivePortfolioResponse from(PositionGlance.ActivePortfolio active) {
            return new ActivePortfolioResponse(
                    PortfolioChoiceResponse.from(active.portfolio()),
                    active.totalValue().toPlainString(),
                    active.cash().toPlainString(),
                    active.initialCapital().toPlainString(),
                    active.investedValue().toPlainString(),
                    active.isValuationComplete(),
                    active.positionCount(),
                    active.assetClassCount(),
                    active.exposure().stream()
                            .map(share -> new ExposureShareResponse(
                                    share.assetClass(), share.share().toPlainString()))
                            .toList(),
                    active.dayChange()
                            .map(change -> new DayChangeResponse(
                                    change.startDay(),
                                    change.isSinceStart(),
                                    change.startValue(),
                                    change.endValue(),
                                    change.simpleReturn()))
                            .orElse(null),
                    active.curve().stream().map(CurvePointResponse::from).toList(),
                    active.benchmarkSymbol().orElse(null),
                    active.benchmarkName().orElse(null),
                    active.benchmarkCurve().stream()
                            .map(CurvePointResponse::from)
                            .toList(),
                    active.valueAtRisk()
                            .map(var -> new ValueAtRiskResponse(
                                    var.confidence(),
                                    var.horizonDays(),
                                    var.amount(),
                                    var.ratio(),
                                    var.lastDay().orElse(null),
                                    var.marketMode(),
                                    var.hasSyntheticHistory()))
                            .orElse(null),
                    active.marketMode(),
                    active.hasSyntheticHistory());
        }
    }

    record ExposureShareResponse(
            String assetClass,
            @Schema(description = "Part de 0 à 1, en texte") String share) {}

    record DayChangeResponse(
            LocalDate startDay, boolean isSinceStart, double startValue, double endValue, double simpleReturn) {}

    record CurvePointResponse(LocalDate day, double value) {

        static CurvePointResponse from(PositionGlance.ValuePoint point) {
            return new CurvePointResponse(point.day(), point.value());
        }
    }

    record ValueAtRiskResponse(
            double confidence,
            int horizonDays,
            double amount,
            double ratio,

            @Schema(
                    types = {"string", "null"},
                    format = "date")
            LocalDate lastDay,

            @Schema(description = "Mode des cours de la VaR : REAL_DELAYED, SIMULATED, REPLAY ou UNKNOWN")
            String marketMode,

            boolean hasSyntheticHistory) {}

    // --- Radar ------------------------------------------------------------------------------

    record RadarEventResponse(
            @Schema(description = "RISK, ANOMALY, MOVE, NEWS ou AGENDA")
            String kind,

            int importance,
            String subject,
            boolean isHeld,
            @Schema(types = {"object", "null"}) MoveFactsResponse move,
            @Schema(types = {"object", "null"}) AnomalyFactsResponse anomaly,
            @Schema(types = {"object", "null"}) RiskFactsResponse risk,
            @Schema(types = {"object", "null"}) NewsFactsResponse news,
            @Schema(types = {"object", "null"}) AgendaFactsResponse agenda) {

        static RadarEventResponse from(RadarEvent event) {
            return new RadarEventResponse(
                    event.kind().name(),
                    event.importance(),
                    event.subject(),
                    event.isHeld(),
                    event.move()
                            .map(move -> new MoveFactsResponse(
                                    move.name(),
                                    move.day(),
                                    move.changeRatio(),
                                    move.relativeVolume().orElse(null)))
                            .orElse(null),
                    event.anomaly()
                            .map(anomaly -> new AnomalyFactsResponse(
                                    anomaly.day(),
                                    anomaly.zScore().orElse(null),
                                    anomaly.sentence().orElse(null)))
                            .orElse(null),
                    event.risk()
                            .map(risk -> new RiskFactsResponse(
                                    risk.trigger(),
                                    risk.side().orElse(null),
                                    risk.quantity()
                                            .map(BigDecimal::toPlainString)
                                            .orElse(null),
                                    risk.triggerPrice()
                                            .map(BigDecimal::toPlainString)
                                            .orElse(null),
                                    risk.lastPrice()
                                            .map(BigDecimal::toPlainString)
                                            .orElse(null),
                                    risk.distanceRatio().orElse(null),
                                    risk.currency().orElse(null),
                                    risk.alertCount().orElse(null)))
                            .orElse(null),
                    event.news()
                            .map(news -> new NewsFactsResponse(
                                    news.title(),
                                    news.publisher(),
                                    news.publishedAt(),
                                    news.tone(),
                                    news.link().orElse(null)))
                            .orElse(null),
                    event.agenda()
                            .map(agenda -> new AgendaFactsResponse(
                                    agenda.title(),
                                    agenda.zone(),
                                    agenda.category(),
                                    agenda.day(),
                                    agenda.startsAt().orElse(null)))
                            .orElse(null));
        }
    }

    record MoveFactsResponse(
            String name,
            LocalDate day,
            double changeRatio,

            @Schema(
                    types = {"number", "null"},
                    description = "Activité relative (F-MKT-22)")
            Double relativeVolume) {}

    record AnomalyFactsResponse(
            LocalDate day,
            @Schema(types = {"number", "null"}) Double zScore,

            @Schema(
                    types = {"string", "null"},
                    description = "La phrase d'ai-service")
            String sentence) {}

    record RiskFactsResponse(
            @Schema(description = "LIMIT, STOP_LOSS, TAKE_PROFIT ou RISK_ALERTS")
            String trigger,

            @Schema(types = {"string", "null"}) String side,
            @Schema(types = {"string", "null"}) String quantity,
            @Schema(types = {"string", "null"}) String triggerPrice,
            @Schema(types = {"string", "null"}) String lastPrice,

            @Schema(
                    types = {"number", "null"},
                    description = "Écart au seuil (F-DSH-02)")
            Double distanceRatio,

            @Schema(types = {"string", "null"}) String currency,
            @Schema(types = {"integer", "null"}) Integer alertCount) {}

    record NewsFactsResponse(
            String title,
            String publisher,
            Instant publishedAt,

            @Schema(description = "positive, neutral ou negative (FinBERT)")
            String tone,

            @Schema(types = {"string", "null"}) String link) {}

    record AgendaFactsResponse(
            String title,
            String zone,
            String category,
            LocalDate day,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant startsAt) {}

    // --- Votre prochaine étape --------------------------------------------------------------

    record NextStepResponse(
            @Schema(
                    description = "LESSON, COMPETITION, ANALYZE_INSTRUMENT, COMPARE_STRATEGIES, RUN_STRESS_TEST,"
                            + " EXPLORE_ALLOCATION ou REVIEW_AI_ANALYSIS")
            String kind,

            @Schema(types = {"object", "null"}) LessonFactsResponse lesson,
            @Schema(types = {"object", "null"}) CompetitionFactsResponse competition,
            @Schema(types = {"object", "null"}) InstrumentFactsResponse instrument,
            @Schema(types = {"object", "null"}) StrategyFactsResponse strategies,
            @Schema(types = {"object", "null"}) StressFactsResponse stressTest,
            @Schema(types = {"object", "null"}) AllocationFactsResponse allocation,
            @Schema(types = {"object", "null"}) AiFactsResponse aiAnalysis) {

        static NextStepResponse from(NextStep step) {
            return new NextStepResponse(
                    step.kind().name(),
                    step.lesson()
                            .map(lesson -> new LessonFactsResponse(
                                    lesson.courseLevel(),
                                    lesson.courseTitle(),
                                    lesson.lessonSlug().orElse(null),
                                    lesson.lessonTitle().orElse(null),
                                    lesson.position(),
                                    lesson.lessonCount(),
                                    lesson.passedCount()))
                            .orElse(null),
                    step.competition()
                            .map(competition -> new CompetitionFactsResponse(
                                    competition.competitionId(),
                                    competition.title(),
                                    competition.status(),
                                    competition.rank().orElse(null),
                                    competition.participantCount(),
                                    competition.endsAt()))
                            .orElse(null),
                    step.instrument()
                            .map(instrument ->
                                    new InstrumentFactsResponse(instrument.symbol(), instrument.isLargestPosition()))
                            .orElse(null),
                    step.strategies()
                            .map(strategies -> new StrategyFactsResponse(
                                    strategies.lastBacktestName().orElse(null),
                                    strategies.lastBacktestId().orElse(null)))
                            .orElse(null),
                    step.stressTest()
                            .map(stress -> new StressFactsResponse(
                                    stress.lastTitle().orElse(null),
                                    stress.lastRunId().orElse(null),
                                    stress.isPublished()))
                            .orElse(null),
                    step.allocation()
                            .map(allocation -> new AllocationFactsResponse(
                                    allocation.positionCount(), allocation.assetClassCount()))
                            .orElse(null),
                    step.aiAnalysis()
                            .map(ai -> new AiFactsResponse(
                                    ai.kind().orElse(null),
                                    ai.symbol().orElse(null),
                                    ai.reference().orElse(null),
                                    ai.at().orElse(null)))
                            .orElse(null));
        }
    }

    record LessonFactsResponse(
            @Schema(description = "BEGINNER, INTERMEDIATE ou ADVANCED")
            String courseLevel,

            String courseTitle,

            @Schema(
                    types = {"string", "null"},
                    description = "Null pour l'évaluation du parcours")
            String lessonSlug,

            @Schema(types = {"string", "null"}) String lessonTitle,
            int position,
            int lessonCount,
            int passedCount) {}

    record CompetitionFactsResponse(
            UUID competitionId,
            String title,
            @Schema(description = "RUNNING ou UPCOMING") String status,
            @Schema(types = {"integer", "null"}) Integer rank,
            int participantCount,
            Instant endsAt) {}

    record InstrumentFactsResponse(String symbol, boolean isLargestPosition) {}

    record StrategyFactsResponse(
            @Schema(types = {"string", "null"}) String lastBacktestName,
            @Schema(types = {"string", "null"}) String lastBacktestId) {}

    record StressFactsResponse(
            @Schema(types = {"string", "null"}) String lastTitle,
            @Schema(types = {"string", "null"}) String lastRunId,
            boolean isPublished) {}

    record AllocationFactsResponse(int positionCount, int assetClassCount) {}

    record AiFactsResponse(
            @Schema(
                    types = {"string", "null"},
                    description = "PREDICTION ou AGENT")
            String kind,

            @Schema(types = {"string", "null"}) String symbol,
            @Schema(types = {"string", "null"}) String reference,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant at) {}

    // --- Espace d'intelligence --------------------------------------------------------------

    record IntelligenceResponse(
            @Schema(types = {"object", "null"}) BacktestPreviewResponse backtest,
            @Schema(types = {"object", "null"}) PredictionPreviewResponse prediction,
            @Schema(types = {"object", "null"}) AgentPreviewResponse agent,
            @Schema(types = {"object", "null"}) StressPreviewResponse stressTest,
            @Schema(types = {"object", "null"}) ModelPreviewResponse model) {

        static IntelligenceResponse from(Intelligence intelligence) {
            return new IntelligenceResponse(
                    intelligence
                            .backtest()
                            .map(backtest -> new BacktestPreviewResponse(
                                    backtest.id(),
                                    backtest.name(),
                                    backtest.symbol(),
                                    backtest.currency(),
                                    backtest.firstDay(),
                                    backtest.lastDay(),
                                    backtest.isSynthetic(),
                                    backtest.strategies().stream()
                                            .map(line -> new StrategyLineResponse(
                                                    line.name(),
                                                    line.isBuyAndHold(),
                                                    line.totalReturn(),
                                                    line.points()))
                                            .toList()))
                            .orElse(null),
                    intelligence
                            .prediction()
                            .map(prediction -> new PredictionPreviewResponse(
                                    prediction.id(),
                                    prediction.symbol(),
                                    prediction.createdAt(),
                                    prediction.lastDay(),
                                    prediction.lastClose(),
                                    prediction.currency(),
                                    prediction.horizonSessions(),
                                    prediction.direction(),
                                    prediction.expectedChange(),
                                    prediction.lowerChange(),
                                    prediction.upperChange(),
                                    prediction.intervalLevel(),
                                    prediction.modelVersion(),
                                    prediction.modelLabel()))
                            .orElse(null),
                    intelligence
                            .agent()
                            .map(agent -> new AgentPreviewResponse(
                                    agent.id(),
                                    agent.symbol(),
                                    agent.algorithm(),
                                    agent.computedAt(),
                                    agent.agentReturn().orElse(null),
                                    agent.buyAndHoldReturn().orElse(null),
                                    agent.isSynthetic()))
                            .orElse(null),
                    intelligence
                            .stressTest()
                            .map(stress -> new StressPreviewResponse(
                                    stress.runId(),
                                    stress.title(),
                                    stress.scenarioName(),
                                    stress.computedAt(),
                                    stress.isPublished(),
                                    stress.minimumSolvency(),
                                    stress.banks().stream()
                                            .map(bank -> new BankSolvencyResponse(
                                                    bank.code(),
                                                    bank.name(),
                                                    bank.startSolvency(),
                                                    bank.worstSolvency()))
                                            .toList()))
                            .orElse(null),
                    intelligence
                            .model()
                            .map(model -> new ModelPreviewResponse(
                                    model.id(),
                                    model.name(),
                                    model.referenceCurrency(),
                                    model.lines().stream()
                                            .map(line -> new ModelWeightResponse(
                                                    line.symbol(), line.weight().toPlainString()))
                                            .toList()))
                            .orElse(null));
        }
    }

    record BacktestPreviewResponse(
            String id,
            String name,
            String symbol,
            String currency,
            LocalDate firstDay,
            LocalDate lastDay,
            boolean isSynthetic,
            List<StrategyLineResponse> strategies) {}

    record StrategyLineResponse(
            String name,
            boolean isBuyAndHold,
            double totalReturn,

            @Schema(description = "Valeur en base 100 au départ, en quelques points")
            List<Double> points) {}

    record PredictionPreviewResponse(
            String id,
            String symbol,
            Instant createdAt,
            LocalDate lastDay,
            double lastClose,
            String currency,
            int horizonSessions,
            @Schema(description = "UP, DOWN ou FLAT") String direction,
            double expectedChange,
            double lowerChange,
            double upperChange,

            @Schema(description = "Niveau de l'intervalle, 0,8 pour 80 %")
            double intervalLevel,

            int modelVersion,
            String modelLabel) {}

    record AgentPreviewResponse(
            String id,
            String symbol,
            String algorithm,
            Instant computedAt,
            @Schema(types = {"number", "null"}) Double agentReturn,
            @Schema(types = {"number", "null"}) Double buyAndHoldReturn,
            boolean isSynthetic) {}

    record StressPreviewResponse(
            String runId,
            String title,
            String scenarioName,
            Instant computedAt,
            boolean isPublished,

            @Schema(description = "Minimum de solvabilité de la BCT (circulaire n° 2018-06)")
            double minimumSolvency,

            List<BankSolvencyResponse> banks) {}

    record BankSolvencyResponse(
            String code,
            String name,
            double startSolvency,

            @Schema(description = "Au point le plus bas de l'horizon")
            double worstSolvency) {}

    record ModelPreviewResponse(UUID id, String name, String referenceCurrency, List<ModelWeightResponse> lines) {}

    record ModelWeightResponse(
            String symbol,

            @Schema(description = "Part du modèle, de 0 à 1, en texte")
            String weight) {}
}

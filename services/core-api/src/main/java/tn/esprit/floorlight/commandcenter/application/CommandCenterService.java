package tn.esprit.floorlight.commandcenter.application;

import jakarta.annotation.PreDestroy;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.challenges.MyCompetitions;
import tn.esprit.floorlight.commandcenter.domain.CommandCenter;
import tn.esprit.floorlight.commandcenter.domain.Intelligence;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.ModelLine;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.ModelPreview;
import tn.esprit.floorlight.commandcenter.domain.MarketPulse;
import tn.esprit.floorlight.commandcenter.domain.NextStep.AiFacts;
import tn.esprit.floorlight.commandcenter.domain.NextStep.CompetitionFacts;
import tn.esprit.floorlight.commandcenter.domain.NextStep.LessonFacts;
import tn.esprit.floorlight.commandcenter.domain.NextStep.StrategyFacts;
import tn.esprit.floorlight.commandcenter.domain.NextStep.StressFacts;
import tn.esprit.floorlight.commandcenter.domain.NextStepPlan;
import tn.esprit.floorlight.commandcenter.domain.PositionGlance;
import tn.esprit.floorlight.commandcenter.domain.PositionGlance.ActivePortfolio;
import tn.esprit.floorlight.commandcenter.domain.RadarEvent;
import tn.esprit.floorlight.commandcenter.domain.RadarEvent.MoveFacts;
import tn.esprit.floorlight.commandcenter.domain.RadarRanking;
import tn.esprit.floorlight.commandcenter.domain.RelayedReadings;
import tn.esprit.floorlight.commandcenter.domain.RelayedReadings.AiAnalyses;
import tn.esprit.floorlight.commandcenter.domain.TriggerProximity;
import tn.esprit.floorlight.commandcenter.domain.TriggerProximity.Trigger;
import tn.esprit.floorlight.learning.LearnerNextLessons;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.LatestPrices;
import tn.esprit.floorlight.portfolio.PortfolioOverviews;
import tn.esprit.floorlight.portfolio.PortfolioOverviews.HeldPosition;
import tn.esprit.floorlight.portfolio.PortfolioOverviews.PortfolioOverview;
import tn.esprit.floorlight.risk.OpenRiskAlerts;
import tn.esprit.floorlight.risk.PortfolioValueAtRisk;
import tn.esprit.floorlight.structuring.PublishedModelPortfolios;
import tn.esprit.floorlight.trading.OwnerTrading;
import tn.esprit.floorlight.trading.OwnerTrading.OrderSummary;
import tn.esprit.floorlight.trading.OwnerTrading.ProtectionSummary;

/**
 * Le Command Center d'un utilisateur (EXT-243, B.7) : chaque zone lue par l'API publique de son
 * module, ou chez son service avec le jeton de l'utilisateur. Les lectures partent en même temps
 * (fils virtuels) ; aucune ne tient de connexion à la base pendant un appel à un autre service
 * (ADR-108 D16) : ce service n'ouvre aucune transaction, chaque module ouvre et ferme les siennes.
 * Une zone en panne reste vide ; les autres s'affichent.
 */
@Service
public class CommandCenterService {

    private static final Logger LOGGER = LoggerFactory.getLogger(CommandCenterService.class);

    static final String PORTFOLIO_MANAGE = "portfolio:manage";
    static final String MARKET_READ = "market:read";
    static final String ACADEMY_LEARN = "academy:learn";
    static final String ARENA_COMPETE = "arena:compete";
    static final String STRUCTURING_READ = "structuring:read";
    static final String STRUCTURING_MANAGE = "structuring:manage";
    /** Ordres qui attendent encore leur seuil. */
    static final Set<String> WAITING_STATUSES = Set.of("PENDING", "PARTIALLY_FILLED");

    static final String LIMIT_ORDER = "LIMIT";
    /** Les séances inhabituelles et l'actualité regardées : les deux plus grandes positions. */
    static final int WATCHED_POSITIONS = 2;
    /** Une séance inhabituelle compte au Radar si elle date de 5 jours au plus. */
    static final int RECENT_ANOMALY_DAYS = 5;
    /** Une actualité compte au Radar si elle date de 3 jours au plus. */
    static final int RECENT_NEWS_DAYS = 3;

    static final String CASH = "CASH";

    private final PortfolioOverviews portfolios;
    private final PortfolioValueAtRisk valueAtRisk;
    private final OwnerTrading trading;
    private final LatestPrices prices;
    private final InstrumentCatalogue catalogue;
    private final OpenRiskAlerts riskAlerts;
    private final LearnerNextLessons lessons;
    private final MyCompetitions competitions;
    private final PublishedModelPortfolios models;
    private final RelayedReadings relayed;
    private final CommandCenterCache cache;
    private final Clock clock;
    private final ExecutorService readers = Executors.newVirtualThreadPerTaskExecutor();

    /** La zone « Votre position », et les positions du portefeuille affiché, de la plus grande à la plus petite. */
    private record PositionReading(PositionGlance glance, List<HeldPosition> held) {}

    CommandCenterService(
            PortfolioOverviews portfolios,
            PortfolioValueAtRisk valueAtRisk,
            OwnerTrading trading,
            LatestPrices prices,
            InstrumentCatalogue catalogue,
            OpenRiskAlerts riskAlerts,
            LearnerNextLessons lessons,
            MyCompetitions competitions,
            PublishedModelPortfolios models,
            RelayedReadings relayed,
            CommandCenterCache cache,
            Clock clock) {
        this.portfolios = portfolios;
        this.valueAtRisk = valueAtRisk;
        this.trading = trading;
        this.prices = prices;
        this.catalogue = catalogue;
        this.riskAlerts = riskAlerts;
        this.lessons = lessons;
        this.competitions = competitions;
        this.models = models;
        this.relayed = relayed;
        this.cache = cache;
        this.clock = clock;
    }

    @PreDestroy
    void stopReaders() {
        readers.close();
    }

    public CommandCenter read(CommandCenterViewer viewer, Optional<UUID> portfolioId) {
        return cache.getOrCompute(viewer.id(), portfolioId, () -> compute(viewer, portfolioId));
    }

    private CommandCenter compute(CommandCenterViewer viewer, Optional<UUID> portfolioId) {
        CompletableFuture<Optional<MarketPulse>> pulse = viewer.can(MARKET_READ)
                ? async("pouls des marchés", () -> relayed.marketPulse(viewer.token()), Optional.empty())
                : CompletableFuture.completedFuture(Optional.empty());
        CompletableFuture<AiAnalyses> ai = async(
                "analyses IA",
                () -> relayed.latestAiAnalyses(viewer.token()),
                new AiAnalyses(Optional.empty(), Optional.empty()));
        CompletableFuture<Optional<Intelligence.BacktestPreview>> backtest =
                async("dernier backtest", () -> relayed.latestBacktest(viewer.token()), Optional.empty());
        CompletableFuture<Optional<Intelligence.StressPreview>> stress = async(
                "dernier stress test",
                () -> relayed.latestOwnStressTest(viewer.token())
                        .or(() -> relayed.latestPublishedStressTest(viewer.token())),
                Optional.empty());
        CompletableFuture<Optional<PositionReading>> position = viewer.can(PORTFOLIO_MANAGE)
                ? async("position", () -> Optional.of(positionOf(viewer, portfolioId)), Optional.empty())
                : CompletableFuture.completedFuture(Optional.empty());
        CompletableFuture<Optional<LessonFacts>> lesson = viewer.can(ACADEMY_LEARN)
                ? async("leçon à reprendre", () -> lessonOf(viewer), Optional.empty())
                : CompletableFuture.completedFuture(Optional.empty());
        CompletableFuture<Optional<CompetitionFacts>> competition = viewer.can(ARENA_COMPETE)
                ? async("concours en cours", () -> competitionOf(viewer), Optional.empty())
                : CompletableFuture.completedFuture(Optional.empty());
        CompletableFuture<Optional<ModelPreview>> model = viewer.canAny(STRUCTURING_READ, STRUCTURING_MANAGE)
                ? async("modèle publié", this::latestModel, Optional.empty())
                : CompletableFuture.completedFuture(Optional.empty());

        Optional<PositionReading> reading = position.join();
        Optional<PositionGlance> glance = reading.map(PositionReading::glance);
        Optional<MarketPulse> marketPulse = pulse.join();
        List<HeldPosition> held = reading.map(PositionReading::held).orElse(List.of());
        List<RadarEvent> radar =
                RadarRanking.chosen(radarCandidates(viewer, marketPulse, glance.flatMap(PositionGlance::active), held));
        AiAnalyses aiAnalyses = ai.join();
        Optional<Intelligence.BacktestPreview> lastBacktest = backtest.join();
        Optional<Intelligence.StressPreview> lastStress = stress.join();
        Intelligence intelligence =
                new Intelligence(lastBacktest, aiAnalyses.prediction(), aiAnalyses.agent(), lastStress, model.join());
        Optional<ActivePortfolio> active = glance.flatMap(PositionGlance::active);
        NextStepPlan.Facts facts = new NextStepPlan.Facts(
                lesson.join(),
                competition.join(),
                largestOf(held),
                active.map(ActivePortfolio::positionCount).orElse(0),
                active.map(ActivePortfolio::assetClassCount).orElse(0),
                new StrategyFacts(
                        lastBacktest.map(Intelligence.BacktestPreview::name),
                        lastBacktest.map(Intelligence.BacktestPreview::id)),
                new StressFacts(
                        lastStress.map(Intelligence.StressPreview::title),
                        lastStress.map(Intelligence.StressPreview::runId),
                        lastStress.map(Intelligence.StressPreview::isPublished).orElse(false)),
                aiFactsOf(aiAnalyses));
        return new CommandCenter(clock.instant(), marketPulse, glance, radar, NextStepPlan.of(facts), intelligence);
    }

    /** Une lecture en parallèle ; en panne, sa valeur vide et une ligne au journal, sans le jeton. */
    private <T> CompletableFuture<T> async(String reading, Supplier<T> read, T whenUnavailable) {
        return CompletableFuture.supplyAsync(read, readers).exceptionally(problem -> {
            LOGGER.warn("Command Center : lecture « {} » indisponible ({})", reading, problem.getMessage());
            return whenUnavailable;
        });
    }

    private PositionReading positionOf(CommandCenterViewer viewer, Optional<UUID> requested) {
        List<PortfolioOverviews.PortfolioChoice> owned = portfolios.portfoliosOf(viewer.id(), viewer.roles());
        List<PositionGlance.PortfolioChoice> choices = owned.stream()
                .map(choice -> new PositionGlance.PortfolioChoice(
                        choice.id(), choice.name(), choice.referenceCurrency(), choice.kind()))
                .toList();
        Optional<UUID> shown = requested
                .filter(id -> owned.stream().anyMatch(choice -> choice.id().equals(id)))
                .or(() -> owned.stream().findFirst().map(PortfolioOverviews.PortfolioChoice::id));
        Optional<PortfolioOverview> overview =
                shown.flatMap(id -> portfolios.overviewOf(viewer.id(), viewer.roles(), id));
        List<HeldPosition> held = overview.map(PortfolioOverview::positions).orElse(List.of()).stream()
                .sorted(Comparator.comparing((HeldPosition position) ->
                                position.marketValue().orElse(BigDecimal.ZERO))
                        .reversed())
                .toList();
        return new PositionReading(new PositionGlance(choices, overview.map(found -> activeOf(viewer, found))), held);
    }

    private ActivePortfolio activeOf(CommandCenterViewer viewer, PortfolioOverview overview) {
        Optional<PositionGlance.ValueAtRisk> risk;
        try {
            risk = valueAtRisk
                    .historicalOf(viewer.id(), overview.portfolio().id())
                    .map(var -> new PositionGlance.ValueAtRisk(
                            var.confidence(), var.horizonDays(), var.amount(), var.ratio(), var.lastDay()));
        } catch (RuntimeException unavailable) {
            LOGGER.warn("Command Center : VaR indisponible ({})", unavailable.getMessage());
            risk = Optional.empty();
        }
        Set<String> classes =
                overview.positions().stream().map(HeldPosition::assetClass).collect(Collectors.toSet());
        Optional<PortfolioOverviews.PerformanceGlance> performance = overview.performance();
        return new ActivePortfolio(
                new PositionGlance.PortfolioChoice(
                        overview.portfolio().id(),
                        overview.portfolio().name(),
                        overview.portfolio().referenceCurrency(),
                        overview.portfolio().kind()),
                overview.totalValue(),
                overview.cash(),
                overview.initialCapital(),
                overview.investedValue(),
                overview.isValuationComplete(),
                overview.positions().size(),
                classes.size(),
                overview.exposure().stream()
                        .map(share -> new PositionGlance.ExposureShare(share.assetClass(), share.share()))
                        .toList(),
                performance
                        .flatMap(PortfolioOverviews.PerformanceGlance::dayChange)
                        .map(change -> new PositionGlance.DayChange(
                                change.startDay(),
                                change.isSinceStart(),
                                change.startValue(),
                                change.endValue(),
                                change.simpleReturn())),
                performance.map(glance -> points(glance.curve())).orElse(List.of()),
                performance.map(PortfolioOverviews.PerformanceGlance::benchmarkSymbol),
                performance.map(PortfolioOverviews.PerformanceGlance::benchmarkName),
                performance.map(glance -> points(glance.benchmarkCurve())).orElse(List.of()),
                risk,
                performance
                        .map(PortfolioOverviews.PerformanceGlance::marketMode)
                        .orElse("UNKNOWN"),
                performance
                        .map(PortfolioOverviews.PerformanceGlance::hasSyntheticHistory)
                        .orElse(false));
    }

    private static List<PositionGlance.ValuePoint> points(List<PortfolioOverviews.ValuePoint> points) {
        return points.stream()
                .map(point -> new PositionGlance.ValuePoint(point.day(), point.value()))
                .toList();
    }

    private static Optional<String> largestOf(List<HeldPosition> held) {
        return held.stream().findFirst().map(HeldPosition::symbol);
    }

    private List<RadarEvent> radarCandidates(
            CommandCenterViewer viewer,
            Optional<MarketPulse> pulse,
            Optional<ActivePortfolio> active,
            List<HeldPosition> held) {
        Set<String> heldSymbols = held.stream().map(HeldPosition::symbol).collect(Collectors.toSet());
        LocalDate today = LocalDate.ofInstant(clock.instant(), ZoneOffset.UTC);
        List<RadarEvent> candidates = new ArrayList<>();
        pulse.ifPresent(market -> {
            market.movers().stream()
                    .filter(mover ->
                            mover.changeRatio().isPresent() && mover.lastDay().isPresent())
                    .map(mover -> RadarEvent.move(
                            mover.symbol(),
                            heldSymbols.contains(mover.symbol()),
                            new MoveFacts(
                                    mover.name(),
                                    mover.lastDay().orElseThrow(),
                                    mover.changeRatio().orElseThrow(),
                                    mover.relativeVolume())))
                    .forEach(candidates::add);
            market.agenda().stream()
                    .findFirst()
                    .map(event -> RadarEvent.agenda(event, today))
                    .ifPresent(candidates::add);
        });
        if (active.isPresent()) {
            UUID portfolioId = active.orElseThrow().portfolio().id();
            candidates.addAll(nearTriggers(portfolioId));
            long alerts = riskAlerts.countByOwner().getOrDefault(viewer.id(), 0L);
            if (alerts > 0) {
                candidates.add(RadarEvent.riskAlerts((int) alerts));
            }
            List<String> watched = held.stream()
                    .limit(WATCHED_POSITIONS)
                    .map(HeldPosition::symbol)
                    .toList();
            candidates.addAll(watchedEvents(viewer, watched, today));
        }
        return candidates;
    }

    /** Ordres à cours limité en attente et protections, à 3 % ou moins de leur seuil (F-DSH-02). */
    private List<RadarEvent> nearTriggers(UUID portfolioId) {
        List<RadarEvent> events = new ArrayList<>();
        for (OrderSummary order : trading.ordersOf(List.of(portfolioId))) {
            if (WAITING_STATUSES.contains(order.status())
                    && LIMIT_ORDER.equals(order.type())
                    && order.limitPrice() != null) {
                near(
                                order.symbol(),
                                Trigger.LIMIT,
                                Optional.of(order.side()),
                                Optional.of(order.quantity().subtract(order.filledQuantity())),
                                order.limitPrice())
                        .ifPresent(events::add);
            }
        }
        for (ProtectionSummary protection : trading.liveProtectionsOf(List.of(portfolioId))) {
            if (protection.stopLossPrice() != null) {
                near(
                                protection.symbol(),
                                Trigger.STOP_LOSS,
                                Optional.empty(),
                                Optional.empty(),
                                protection.stopLossPrice())
                        .ifPresent(events::add);
            }
            if (protection.takeProfitPrice() != null) {
                near(
                                protection.symbol(),
                                Trigger.TAKE_PROFIT,
                                Optional.empty(),
                                Optional.empty(),
                                protection.takeProfitPrice())
                        .ifPresent(events::add);
            }
        }
        return events;
    }

    private Optional<RadarEvent> near(
            String symbol,
            Trigger trigger,
            Optional<String> side,
            Optional<BigDecimal> quantity,
            BigDecimal threshold) {
        Optional<LatestPrice> last = prices.latest(symbol);
        String currency = catalogue.find(symbol).map(InstrumentTerms::currency).orElse("");
        return last.flatMap(price -> TriggerProximity.near(symbol, trigger, side, quantity, threshold, price.price()))
                .map(nearTrigger -> RadarEvent.nearTrigger(nearTrigger, currency));
    }

    /** Séances inhabituelles et dernière actualité des plus grandes positions. */
    private List<RadarEvent> watchedEvents(CommandCenterViewer viewer, List<String> symbols, LocalDate today) {
        List<CompletableFuture<List<RadarEvent>>> readings = symbols.stream()
                .map(symbol -> async(
                        "séances et actualité de " + symbol,
                        () -> eventsOf(viewer, symbol, today),
                        List.<RadarEvent>of()))
                .toList();
        return readings.stream().flatMap(reading -> reading.join().stream()).toList();
    }

    private List<RadarEvent> eventsOf(CommandCenterViewer viewer, String symbol, LocalDate today) {
        List<RadarEvent> events = new ArrayList<>();
        relayed.anomaliesOf(viewer.token(), symbol).stream()
                .filter(anomaly -> !anomaly.day().isBefore(today.minusDays(RECENT_ANOMALY_DAYS)))
                .findFirst()
                .map(anomaly -> RadarEvent.anomaly(symbol, anomaly))
                .ifPresent(events::add);
        relayed.latestNewsOf(viewer.token(), symbol)
                .filter(news -> !LocalDate.ofInstant(news.publishedAt(), ZoneOffset.UTC)
                        .isBefore(today.minusDays(RECENT_NEWS_DAYS)))
                .map(news -> RadarEvent.news(symbol, news))
                .ifPresent(events::add);
        return events;
    }

    private Optional<LessonFacts> lessonOf(CommandCenterViewer viewer) {
        return lessons.nextOf(viewer.id())
                .map(next -> new LessonFacts(
                        next.courseLevel(),
                        next.courseTitle(),
                        next.lessonSlug(),
                        next.lessonTitle(),
                        next.position(),
                        next.lessonCount(),
                        next.passedCount()));
    }

    private Optional<CompetitionFacts> competitionOf(CommandCenterViewer viewer) {
        return competitions
                .currentOf(viewer.id(), viewer.roles())
                .map(standing -> new CompetitionFacts(
                        standing.competitionId(),
                        standing.title(),
                        standing.status(),
                        standing.rank().isPresent()
                                ? Optional.of(standing.rank().getAsInt())
                                : Optional.empty(),
                        standing.participantCount(),
                        standing.endsAt()));
    }

    private Optional<ModelPreview> latestModel() {
        return models.latest()
                .map(model -> new ModelPreview(
                        model.id(),
                        model.name(),
                        model.referenceCurrency(),
                        model.lines().stream()
                                .map(line -> new ModelLine(line.symbol(), line.weight()))
                                .toList()));
    }

    private static AiFacts aiFactsOf(AiAnalyses analyses) {
        if (analyses.prediction().isPresent()) {
            Intelligence.PredictionPreview prediction = analyses.prediction().orElseThrow();
            return new AiFacts(
                    Optional.of("PREDICTION"),
                    Optional.of(prediction.symbol()),
                    Optional.of(prediction.id()),
                    Optional.of(prediction.createdAt()));
        }
        return analyses.agent()
                .map(agent -> new AiFacts(
                        Optional.of("AGENT"),
                        Optional.of(agent.symbol()),
                        Optional.of(agent.id()),
                        Optional.of(agent.computedAt())))
                .orElse(new AiFacts(Optional.empty(), Optional.empty(), Optional.empty(), Optional.empty()));
    }
}

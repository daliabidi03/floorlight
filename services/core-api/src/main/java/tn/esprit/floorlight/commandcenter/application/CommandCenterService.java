package tn.esprit.floorlight.commandcenter.application;

import jakarta.annotation.PreDestroy;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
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
    /** Les ordres et protections ne se lisent qu'avec le droit de passer des ordres (leurs routes). */
    static final String ORDER_PLACE = "order:place";
    /** Ordres qui attendent encore leur seuil. */
    static final Set<String> WAITING_STATUSES = Set.of("PENDING", "PARTIALLY_FILLED");

    static final String LIMIT_ORDER = "LIMIT";
    /** Les séances inhabituelles et l'actualité regardées : les deux plus grandes positions. */
    static final int WATCHED_POSITIONS = 2;
    /** Une séance inhabituelle compte au Radar si elle date de 5 jours au plus. */
    static final int RECENT_ANOMALY_DAYS = 5;
    /** Une actualité compte au Radar si elle date de 3 jours au plus. */
    static final int RECENT_NEWS_DAYS = 3;
    /**
     * Le temps donné à toutes les lectures (EXT-243, relecture n° 2) : sous les 10 s du gateway, une
     * source lente laisse sa zone vide au lieu de faire échouer tout l'écran.
     */
    static final Duration READ_BUDGET = Duration.ofSeconds(7);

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
        return cache.getOrCompute(viewer.id(), portfolioId, () -> {
            Readings readings = new Readings(System.nanoTime() + READ_BUDGET.toNanos());
            CommandCenter center = compute(viewer, portfolioId, readings);
            // Une zone vide par panne ou lenteur n'est pas gardée : le prochain affichage relit tout
            return new CommandCenterCache.Computed(center, !readings.isDegraded());
        });
    }

    /** Les lectures d'un affichage : leur échéance commune, et si l'une a manqué. */
    private static final class Readings {
        private final long deadline;
        private final AtomicBoolean degraded = new AtomicBoolean(false);

        Readings(long deadline) {
            this.deadline = deadline;
        }

        void markDegraded() {
            degraded.set(true);
        }

        boolean isDegraded() {
            return degraded.get();
        }
    }

    private CommandCenter compute(CommandCenterViewer viewer, Optional<UUID> portfolioId, Readings readings) {
        CompletableFuture<Optional<MarketPulse>> pulse = viewer.can(MARKET_READ)
                ? async(readings, "pouls des marchés", () -> relayed.marketPulse(viewer.token()), Optional.empty())
                : CompletableFuture.completedFuture(Optional.empty());
        CompletableFuture<AiAnalyses> ai = async(
                readings,
                "analyses IA",
                () -> relayed.latestAiAnalyses(viewer.token()),
                new AiAnalyses(Optional.empty(), Optional.empty()));
        CompletableFuture<Optional<Intelligence.BacktestPreview>> backtest =
                async(readings, "dernier backtest", () -> relayed.latestBacktest(viewer.token()), Optional.empty());
        CompletableFuture<Optional<Intelligence.StressPreview>> stress = async(
                readings,
                "dernier stress test",
                () -> relayed.latestOwnStressTest(viewer.token())
                        .or(() -> relayed.latestPublishedStressTest(viewer.token())),
                Optional.empty());
        CompletableFuture<Optional<PositionReading>> position = viewer.can(PORTFOLIO_MANAGE)
                ? async(
                        readings,
                        "position",
                        () -> Optional.of(positionOf(viewer, portfolioId, readings)),
                        Optional.empty())
                : CompletableFuture.completedFuture(Optional.empty());
        CompletableFuture<Optional<LessonFacts>> lesson = viewer.can(ACADEMY_LEARN)
                ? async(readings, "leçon à reprendre", () -> lessonOf(viewer), Optional.empty())
                : CompletableFuture.completedFuture(Optional.empty());
        CompletableFuture<Optional<CompetitionFacts>> competition = viewer.can(ARENA_COMPETE)
                ? async(readings, "concours en cours", () -> competitionOf(viewer), Optional.empty())
                : CompletableFuture.completedFuture(Optional.empty());
        CompletableFuture<Optional<ModelPreview>> model = viewer.canAny(STRUCTURING_READ, STRUCTURING_MANAGE)
                ? async(readings, "modèle publié", this::latestModel, Optional.empty())
                : CompletableFuture.completedFuture(Optional.empty());

        Optional<PositionReading> reading = within(readings, "position", position, Optional.empty());
        Optional<PositionGlance> glance = reading.map(PositionReading::glance);
        Optional<MarketPulse> marketPulse = within(readings, "pouls des marchés", pulse, Optional.empty());
        List<HeldPosition> held = reading.map(PositionReading::held).orElse(List.of());
        Optional<ActivePortfolio> shownPortfolio = glance.flatMap(PositionGlance::active);
        List<RadarEvent> candidates = new ArrayList<>(marketEvents(marketPulse, held));
        if (shownPortfolio.isPresent()) {
            UUID shownId = shownPortfolio.orElseThrow().portfolio().id();
            candidates.addAll(within(
                    readings,
                    "Radar du portefeuille",
                    async(
                            readings,
                            "Radar du portefeuille",
                            () -> portfolioEvents(viewer, shownId, held, readings),
                            List.of()),
                    List.of()));
        }
        List<RadarEvent> radar = RadarRanking.chosen(candidates);
        AiAnalyses aiAnalyses = within(readings, "analyses IA", ai, new AiAnalyses(Optional.empty(), Optional.empty()));
        Optional<Intelligence.BacktestPreview> lastBacktest =
                within(readings, "dernier backtest", backtest, Optional.empty());
        Optional<Intelligence.StressPreview> lastStress =
                within(readings, "dernier stress test", stress, Optional.empty());
        Intelligence intelligence = new Intelligence(
                lastBacktest,
                aiAnalyses.prediction(),
                aiAnalyses.agent(),
                lastStress,
                within(readings, "modèle publié", model, Optional.empty()));
        Optional<ActivePortfolio> active = glance.flatMap(PositionGlance::active);
        NextStepPlan.Facts facts = new NextStepPlan.Facts(
                within(readings, "leçon à reprendre", lesson, Optional.empty()),
                within(readings, "concours en cours", competition, Optional.empty()),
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

    /**
     * Une lecture en parallèle ; en panne, sa valeur vide et une ligne au journal, sans le jeton. Le
     * fil virtuel reçoit le contexte de journal de la requête (identifiant de corrélation).
     */
    private <T> CompletableFuture<T> async(Readings readings, String reading, Supplier<T> read, T whenUnavailable) {
        Map<String, String> context = MDC.getCopyOfContextMap();
        Supplier<T> withContext = () -> {
            if (context != null) {
                MDC.setContextMap(context);
            }
            try {
                return read.get();
            } finally {
                MDC.clear();
            }
        };
        return CompletableFuture.supplyAsync(withContext, readers).exceptionally(problem -> {
            readings.markDegraded();
            LOGGER.warn(
                    "Command Center : lecture « {} » indisponible ({} : {})",
                    reading,
                    problem.getClass().getSimpleName(),
                    problem.getMessage());
            return whenUnavailable;
        });
    }

    /** La valeur d'une lecture, ou sa valeur vide si elle n'a pas fini avant l'échéance commune. */
    private static <T> T within(Readings readings, String reading, CompletableFuture<T> future, T whenLate) {
        long remaining = Math.max(0, readings.deadline - System.nanoTime());
        try {
            return future.get(remaining, TimeUnit.NANOSECONDS);
        } catch (TimeoutException late) {
            readings.markDegraded();
            LOGGER.warn("Command Center : lecture « {} » trop lente, zone vide", reading);
            return whenLate;
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            readings.markDegraded();
            return whenLate;
        } catch (ExecutionException failed) {
            readings.markDegraded();
            // Impossible : chaque lecture rend sa valeur vide en cas de panne (async)
            LOGGER.warn("Command Center : lecture « {} » indisponible", reading);
            return whenLate;
        }
    }

    private PositionReading positionOf(CommandCenterViewer viewer, Optional<UUID> requested, Readings readings) {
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
        // La VaR est lue pendant que le portefeuille se compose : deux appels à market-engine en même temps
        Optional<CompletableFuture<Optional<PositionGlance.ValueAtRisk>>> risk =
                overview.map(found -> async(readings, "VaR", () -> valueAtRiskOf(viewer, found), Optional.empty()));
        return new PositionReading(
                new PositionGlance(
                        choices,
                        overview.map(found ->
                                activeOf(found, within(readings, "VaR", risk.orElseThrow(), Optional.empty())))),
                held);
    }

    /** La VaR historique du portefeuille, avec la nature de ses cours (simulés, synthétiques). */
    private Optional<PositionGlance.ValueAtRisk> valueAtRiskOf(CommandCenterViewer viewer, PortfolioOverview overview) {
        return valueAtRisk
                .historicalOf(viewer.id(), overview.portfolio().id())
                .map(var -> new PositionGlance.ValueAtRisk(
                        var.confidence(),
                        var.horizonDays(),
                        var.amount(),
                        var.ratio(),
                        var.lastDay(),
                        var.marketMode(),
                        var.hasSyntheticHistory()));
    }

    private ActivePortfolio activeOf(PortfolioOverview overview, Optional<PositionGlance.ValueAtRisk> risk) {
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

    /** Les événements du marché : plus fortes hausse et baisse, prochaine publication officielle. */
    private List<RadarEvent> marketEvents(Optional<MarketPulse> pulse, List<HeldPosition> held) {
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
        return candidates;
    }

    /**
     * Les événements du portefeuille affiché : seuils proches, alertes ouvertes, séances inhabituelles
     * et actualité des plus grandes positions. Lus ensemble, à part : une panne ne vide qu'eux.
     */
    private List<RadarEvent> portfolioEvents(
            CommandCenterViewer viewer, UUID portfolioId, List<HeldPosition> held, Readings readings) {
        LocalDate today = LocalDate.ofInstant(clock.instant(), ZoneOffset.UTC);
        List<RadarEvent> candidates = new ArrayList<>(viewer.can(ORDER_PLACE) ? nearTriggers(portfolioId) : List.of());
        long alerts = riskAlerts.countOpenOf(portfolioId);
        if (alerts > 0) {
            candidates.add(RadarEvent.riskAlerts((int) alerts));
        }
        List<String> watched =
                held.stream().limit(WATCHED_POSITIONS).map(HeldPosition::symbol).toList();
        candidates.addAll(watchedEvents(viewer, watched, today, readings));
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
    private List<RadarEvent> watchedEvents(
            CommandCenterViewer viewer, List<String> symbols, LocalDate today, Readings readings) {
        List<CompletableFuture<List<RadarEvent>>> watched = symbols.stream()
                .map(symbol -> async(
                        readings,
                        "séances et actualité de " + symbol,
                        () -> eventsOf(viewer, symbol, today),
                        List.<RadarEvent>of()))
                .toList();
        return watched.stream()
                .flatMap(reading -> within(readings, "séances et actualité", reading, List.<RadarEvent>of()).stream())
                .toList();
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

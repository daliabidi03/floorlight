package tn.esprit.floorlight.demo.application;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.SplittableRandom;
import java.util.TreeMap;
import java.util.UUID;
import java.util.random.RandomGenerator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import tn.esprit.floorlight.demo.domain.DemoClientPlan;
import tn.esprit.floorlight.demo.domain.DemoClientPlan.PlannedPortfolio;
import tn.esprit.floorlight.demo.domain.DemoInstrument;
import tn.esprit.floorlight.demo.domain.DemoOrder;
import tn.esprit.floorlight.demo.domain.DemoPlatform;
import tn.esprit.floorlight.demo.domain.DemoPlatform.Placement;
import tn.esprit.floorlight.demo.domain.DemoPlatform.RiskLimit;
import tn.esprit.floorlight.demo.domain.DemoProfile;
import tn.esprit.floorlight.demo.domain.DemoTrader;
import tn.esprit.floorlight.demo.domain.OpenInstrument;
import tn.esprit.floorlight.demo.domain.PendingDemoOrder;
import tn.esprit.floorlight.demo.domain.PortfolioView;
import tn.esprit.floorlight.demo.domain.RealHistory;
import tn.esprit.floorlight.demo.domain.RealHistory.InstrumentHistory;
import tn.esprit.floorlight.demo.domain.ReplayTime;
import tn.esprit.floorlight.demo.domain.ReplayedRates;
import tn.esprit.floorlight.demo.domain.ReplayedSession;
import tn.esprit.floorlight.demo.domain.SessionTick;
import tn.esprit.floorlight.demo.domain.SessionTicks;
import tn.esprit.floorlight.identity.DemoClients;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.market.ReplayedQuotes;
import tn.esprit.floorlight.risk.MarketRiskWatch;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.trading.DayOrderExpiry;

/**
 * Le rejeu des clients de démonstration (ADR-017), jour de bourse après jour de bourse :
 *
 * <ol>
 *   <li>les clients du jour s'inscrivent et ouvrent leurs portefeuilles, avant la première séance ;
 *   <li>les quatre cotations de chaque séance réelle sont publiées dans l'ordre du temps, par la
 *       même porte que celles de market-engine : les ordres en attente et les protections s'en
 *       servent ;
 *   <li>pendant les séances, chaque client décide selon son profil et passe ses ordres par l'API ;
 *   <li>après la dernière clôture : expiration des ordres « jour », veille du risque, et les ordres
 *       en attente depuis longtemps sont parfois annulés.
 * </ol>
 */
public final class DemoReplay {

    private static final Logger LOGGER = LoggerFactory.getLogger(DemoReplay.class);

    /** Les clients du jour s'inscrivent une demi-heure avant la première séance. */
    static final Duration BEFORE_OPENING = Duration.ofMinutes(30);
    /** Contrôles de fin de journée une minute après la dernière clôture. */
    static final Duration AFTER_CLOSE = Duration.ofMinutes(1);
    /** Une semaine d'historique avant le premier jour : sa clôture de la veille est connue. */
    static final int LOOKBACK_DAYS = 7;
    /** Un client décide entre 5 % et 95 % de la séance choisie, jamais à la cloche. */
    static final double EARLIEST_DECISION = 0.05;

    static final double LATEST_DECISION = 0.95;
    /** Un client sur cinq passe en revue ses ordres en attente chaque soir. */
    static final double REVIEW_PROBABILITY = 0.2;
    /** Le client prudent se fixe ses limites : 15 % par instrument, 70 % en actions. */
    static final List<RiskLimit> PRUDENT_LIMITS = List.of(
            new RiskLimit("MAX_POSITION_WEIGHT", null, "0.15", "WARN"),
            new RiskLimit("MAX_ASSET_CLASS_WEIGHT", "EQUITY", "0.70", "WARN"));

    /** Combien de clients, sur combien de mois jusqu'à {@code lastDay}, avec quelle graine. */
    public record Settings(int clients, int months, long seed, LocalDate lastDay) {}

    /** Ce que le rejeu a produit, écrit dans le journal du processus et le journal d'audit. */
    public record Report(
            int cohort,
            int clients,
            int portfolios,
            int days,
            LocalDate firstDay,
            LocalDate lastDay,
            int instruments,
            int ordersAccepted,
            int ordersRefused,
            int ordersCancelled) {}

    private final Settings settings;
    private final RealHistory history;
    private final InstrumentCatalogue catalogue;
    private final ReplayTime time;
    private final ReplayedQuotes quotes;
    private final DemoClients clients;
    private final DemoPlatform platform;
    private final DayOrderExpiry dayOrderExpiry;
    private final MarketRiskWatch riskWatch;
    private final ApplicationEventPublisher events;

    private final Map<String, BigDecimal> latestPrices = new HashMap<>();
    private int ordersAccepted;
    private int ordersRefused;
    private int ordersCancelled;

    public DemoReplay(
            Settings settings,
            RealHistory history,
            InstrumentCatalogue catalogue,
            ReplayTime time,
            ReplayedQuotes quotes,
            DemoClients clients,
            DemoPlatform platform,
            DayOrderExpiry dayOrderExpiry,
            MarketRiskWatch riskWatch,
            ApplicationEventPublisher events) {
        this.settings = settings;
        this.history = history;
        this.catalogue = catalogue;
        this.time = time;
        this.quotes = quotes;
        this.clients = clients;
        this.platform = platform;
        this.dayOrderExpiry = dayOrderExpiry;
        this.riskWatch = riskWatch;
        this.events = events;
    }

    /** Un client inscrit : son plan, son générateur à graine fixe, ses portefeuilles. */
    private record ActiveClient(DemoClientPlan plan, UUID id, RandomGenerator random, List<UUID> portfolios) {}

    /** Ce qui arrive pendant une journée, dans l'ordre du temps. */
    private sealed interface DayEvent permits Tick, Decision {
        Instant at();

        /** À instant égal, les cotations passent avant les décisions. */
        int rank();
    }

    private record Tick(SessionTick tick) implements DayEvent {
        @Override
        public Instant at() {
            return tick.at();
        }

        @Override
        public int rank() {
            return 0;
        }
    }

    private record Decision(Instant at, ActiveClient client) implements DayEvent {
        @Override
        public int rank() {
            return 1;
        }
    }

    public Report run() {
        LocalDate lastDay = settings.lastDay();
        LocalDate firstDay = lastDay.minusMonths(settings.months());
        Map<String, DemoInstrument> instruments = new HashMap<>();
        TreeMap<LocalDate, List<ReplayedSession>> sessionsByDay = new TreeMap<>();
        for (InstrumentHistory item : history.load(firstDay.minusDays(LOOKBACK_DAYS), lastDay)) {
            Optional<InstrumentTerms> terms = catalogue.find(item.symbol()).filter(InstrumentTerms::isTradable);
            if (terms.isEmpty()) {
                continue;
            }
            instruments.put(item.symbol(), instrumentOf(item, terms.get()));
            for (ReplayedSession session : item.sessions()) {
                if (!session.day().isBefore(firstDay)) {
                    sessionsByDay
                            .computeIfAbsent(session.day(), ignored -> new ArrayList<>())
                            .add(session);
                } else {
                    latestPrices.put(session.symbol(), session.close());
                }
            }
        }
        if (sessionsByDay.isEmpty()) {
            throw new IllegalStateException("Aucun historique réel du " + firstDay + " au " + lastDay
                    + " : lancez « task data:download » puis « task data:import » (ADR-007 D9).");
        }
        List<LocalDate> days = List.copyOf(sessionsByDay.keySet());
        List<DemoClientPlan> plans = DemoClientPlan.plan(settings.clients(), settings.seed());
        int cohort = clients.nextCohort();
        List<ActiveClient> active = new ArrayList<>();
        int portfolios = 0;
        for (int index = 0; index < days.size(); index++) {
            LocalDate day = days.get(index);
            List<ReplayedSession> sessions = sessionsByDay.get(day);
            Instant firstOpening = sessions.stream()
                    .map(ReplayedSession::opensAt)
                    .min(Comparator.naturalOrder())
                    .orElseThrow();
            Instant lastClosing = sessions.stream()
                    .map(ReplayedSession::closesAt)
                    .max(Comparator.naturalOrder())
                    .orElseThrow();
            time.moveTo(firstOpening.minus(BEFORE_OPENING));
            for (DemoClientPlan plan : plans) {
                // Sur un historique plus court que la fenêtre d'arrivée, les derniers arrivent au dernier jour
                if (Math.min(plan.joinDay(), days.size() - 1) == index) {
                    ActiveClient client = join(cohort, plan);
                    active.add(client);
                    portfolios += client.portfolios().size();
                }
            }
            replayDay(day, sessions, instruments, active);
            time.moveTo(lastClosing.plus(AFTER_CLOSE));
            dayOrderExpiry.expireEndedDayOrders();
            riskWatch.sweep();
            reviewPendingOrders(day, active);
            LOGGER.atInfo()
                    .addKeyValue("day", day)
                    .addKeyValue("progress", (index + 1) + "/" + days.size())
                    .addKeyValue("clients", active.size())
                    .addKeyValue("ordersAccepted", ordersAccepted)
                    .addKeyValue("ordersRefused", ordersRefused)
                    .log("Journée rejouée");
        }
        Report report = new Report(
                cohort,
                active.size(),
                portfolios,
                days.size(),
                days.getFirst(),
                days.getLast(),
                instruments.size(),
                ordersAccepted,
                ordersRefused,
                ordersCancelled);
        events.publishEvent(new AuditableAction(
                null,
                Set.of(),
                AuditAction.DEMO_CLIENTS_GENERATED,
                "DEMO",
                "clients",
                Map.of(
                        "cohort", String.valueOf(report.cohort()),
                        "clients", String.valueOf(report.clients()),
                        "firstDay", report.firstDay().toString(),
                        "lastDay", report.lastDay().toString(),
                        "ordersAccepted", String.valueOf(report.ordersAccepted()))));
        return report;
    }

    private static DemoInstrument instrumentOf(InstrumentHistory item, InstrumentTerms terms) {
        return new DemoInstrument(item.symbol(), item.assetClass(), item.currency(), terms.tickSize(), terms.lotSize());
    }

    private ActiveClient join(int cohort, DemoClientPlan plan) {
        UUID clientId = clients.create(cohort, plan.email(cohort), plan.displayName());
        List<UUID> portfolioIds = new ArrayList<>();
        for (PlannedPortfolio planned : plan.portfolios()) {
            UUID portfolioId = platform.openPortfolio(clientId, planned);
            if (plan.profile() == DemoProfile.PRUDENT) {
                platform.replaceRiskLimits(clientId, portfolioId, PRUDENT_LIMITS);
            }
            portfolioIds.add(portfolioId);
        }
        return new ActiveClient(plan, clientId, new SplittableRandom(plan.seed()), List.copyOf(portfolioIds));
    }

    private void replayDay(
            LocalDate day,
            List<ReplayedSession> sessions,
            Map<String, DemoInstrument> instruments,
            List<ActiveClient> active) {
        List<DayEvent> dayEvents = new ArrayList<>();
        for (ReplayedSession session : sessions) {
            SessionTicks.of(session).forEach(tick -> dayEvents.add(new Tick(tick)));
        }
        for (ActiveClient client : active) {
            if (client.random().nextDouble() < client.plan().profile().actionProbability()) {
                List<ReplayedSession> relevant = sessions.stream()
                        .filter(session -> client.plan()
                                .profile()
                                .assetClasses()
                                .contains(instruments.get(session.symbol()).assetClass()))
                        .toList();
                if (!relevant.isEmpty()) {
                    ReplayedSession chosen = relevant.get(client.random().nextInt(relevant.size()));
                    dayEvents.add(new Decision(decisionInstant(client.random(), chosen), client));
                }
            }
        }
        dayEvents.sort(Comparator.comparing(DayEvent::at).thenComparingInt(DayEvent::rank));
        Map<String, ReplayedSession> sessionOf = new HashMap<>();
        sessions.forEach(session -> sessionOf.put(session.symbol(), session));
        for (DayEvent event : dayEvents) {
            time.moveTo(event.at());
            switch (event) {
                case Tick(SessionTick tick) -> publish(tick);
                case Decision(Instant at, ActiveClient client) -> decide(client, at, sessionOf, instruments);
            }
        }
        LOGGER.atDebug()
                .addKeyValue("day", day)
                .addKeyValue("events", dayEvents.size())
                .log("Événements rejoués");
    }

    private static Instant decisionInstant(RandomGenerator random, ReplayedSession session) {
        long seconds = Duration.between(session.opensAt(), session.closesAt()).toSeconds();
        double share = EARLIEST_DECISION + random.nextDouble() * (LATEST_DECISION - EARLIEST_DECISION);
        return session.opensAt().plusSeconds(Math.round(seconds * share));
    }

    private void publish(SessionTick tick) {
        quotes.publish(
                tick.symbol(),
                tick.price(),
                tick.previousClose(),
                tick.open(),
                tick.high(),
                tick.low(),
                tick.volume(),
                tick.at());
        latestPrices.put(tick.symbol(), tick.price());
    }

    private void decide(
            ActiveClient client,
            Instant at,
            Map<String, ReplayedSession> sessionOf,
            Map<String, DemoInstrument> instruments) {
        List<OpenInstrument> openNow = new ArrayList<>();
        for (ReplayedSession session : sessionOf.values()) {
            BigDecimal price = latestPrices.get(session.symbol());
            boolean isOpen = !at.isBefore(session.opensAt()) && at.isBefore(session.closesAt());
            if (isOpen && price != null) {
                openNow.add(new OpenInstrument(instruments.get(session.symbol()), price));
            }
        }
        openNow.sort(Comparator.comparing(item -> item.instrument().symbol()));
        UUID portfolioId = client.portfolios()
                .get(client.random().nextInt(client.portfolios().size()));
        PortfolioView view = platform.portfolio(client.id(), portfolioId);
        List<DemoOrder> orders = DemoTrader.decide(
                client.random(), client.plan().profile(), view, openNow, new ReplayedRates(latestPrices));
        for (DemoOrder order : orders) {
            Placement placement = platform.place(client.id(), portfolioId, order);
            if (placement.isAccepted()) {
                ordersAccepted++;
            } else {
                ordersRefused++;
                LOGGER.atDebug()
                        .addKeyValue("client", client.plan().number())
                        .addKeyValue("symbol", order.symbol())
                        .addKeyValue("refusal", placement.refusalCode())
                        .log("Ordre de démonstration refusé par la plateforme");
            }
        }
    }

    private void reviewPendingOrders(LocalDate day, List<ActiveClient> active) {
        for (ActiveClient client : active) {
            if (client.random().nextDouble() >= REVIEW_PROBABILITY) {
                continue;
            }
            for (UUID portfolioId : client.portfolios()) {
                List<PendingDemoOrder> pending = platform.pendingOrders(client.id(), portfolioId);
                for (UUID orderId : DemoTrader.staleOrdersToCancel(client.random(), pending, day)) {
                    if (platform.cancel(client.id(), orderId)) {
                        ordersCancelled++;
                    }
                }
            }
        }
    }
}

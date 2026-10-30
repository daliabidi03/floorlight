package tn.esprit.floorlight.demo.api;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ApplicationContext;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.demo.application.DemoReplay;
import tn.esprit.floorlight.demo.application.DemoRetirement;
import tn.esprit.floorlight.demo.domain.DemoPlatform;
import tn.esprit.floorlight.demo.domain.RealHistory;
import tn.esprit.floorlight.demo.domain.ReplayTime;
import tn.esprit.floorlight.identity.DemoClients;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.ReplayedQuotes;
import tn.esprit.floorlight.risk.MarketRiskWatch;
import tn.esprit.floorlight.shared.DemoReplayProfile;
import tn.esprit.floorlight.trading.DayOrderExpiry;

/**
 * {@code task seed:demo} (ADR-017) : retire les clients de démonstration actifs, puis rejoue une
 * nouvelle cohorte, et arrête le processus. Refuse de tourner ailleurs qu'en développement : ces
 * données ne s'appliquent jamais en production.
 */
@Component
@Profile(DemoReplayProfile.NAME)
class DemoReplayRunner implements ApplicationRunner {

    private static final Logger LOGGER = LoggerFactory.getLogger(DemoReplayRunner.class);
    private static final String DEVELOPMENT = "development";

    private final ApplicationContext context;
    private final String environment;
    private final DemoReplay.Settings settings;
    private final boolean isResetOnly;
    private final DemoRetirement retirement;
    private final DemoReplay replay;

    DemoReplayRunner(
            ApplicationContext context,
            @Value("${floorlight.platform.environment:}") String environment,
            @Value("${floorlight.demo.clients:200}") int clientCount,
            @Value("${floorlight.demo.months:6}") int months,
            @Value("${floorlight.demo.seed:2026}") long seed,
            @Value("${floorlight.demo.reset-only:false}") boolean isResetOnly,
            Clock clock,
            RealHistory history,
            InstrumentCatalogue catalogue,
            ReplayTime time,
            ReplayedQuotes quotes,
            DemoClients clients,
            DemoPlatform platform,
            DayOrderExpiry dayOrderExpiry,
            MarketRiskWatch riskWatch,
            ApplicationEventPublisher events) {
        this.context = context;
        this.environment = environment;
        this.isResetOnly = isResetOnly;
        this.retirement = new DemoRetirement(clients, platform, events);
        // Jusqu'à la veille : la journée en cours n'est pas encore de l'historique
        LocalDate yesterday =
                LocalDate.ofInstant(clock.instant(), ZoneOffset.UTC).minusDays(1);
        this.settings = new DemoReplay.Settings(clientCount, months, seed, yesterday);
        this.replay = new DemoReplay(
                settings, history, catalogue, time, quotes, clients, platform, dayOrderExpiry, riskWatch, events);
    }

    @Override
    public void run(ApplicationArguments arguments) {
        if (!DEVELOPMENT.equals(environment)) {
            throw new IllegalStateException(
                    "Les clients de démonstration ne s'appliquent qu'en développement (APP_ENV=development), pas en «"
                            + environment + "»");
        }
        int removed = retirement.retireAll();
        LOGGER.atInfo().addKeyValue("clients", removed).log("Clients de démonstration actifs retirés");
        if (!isResetOnly) {
            DemoReplay.Report report = replay.run();
            LOGGER.atInfo()
                    .addKeyValue("cohort", report.cohort())
                    .addKeyValue("clients", report.clients())
                    .addKeyValue("portfolios", report.portfolios())
                    .addKeyValue("days", report.days())
                    .addKeyValue("firstDay", report.firstDay())
                    .addKeyValue("lastDay", report.lastDay())
                    .addKeyValue("instruments", report.instruments())
                    .addKeyValue("ordersAccepted", report.ordersAccepted())
                    .addKeyValue("ordersRefused", report.ordersRefused())
                    .addKeyValue("ordersCancelled", report.ordersCancelled())
                    .log("Clients de démonstration rejoués");
        }
        System.exit(SpringApplication.exit(context, () -> 0));
    }
}

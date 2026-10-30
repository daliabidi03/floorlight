package tn.esprit.floorlight.admin.application;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.admin.domain.ClientPerformance;
import tn.esprit.floorlight.admin.domain.ClientPopulation;
import tn.esprit.floorlight.admin.domain.CurrencyVolume;
import tn.esprit.floorlight.admin.domain.DayActivities;
import tn.esprit.floorlight.admin.domain.ModuleUsage;
import tn.esprit.floorlight.admin.domain.PerformanceDistribution;
import tn.esprit.floorlight.admin.domain.PlatformModule;
import tn.esprit.floorlight.admin.domain.PlatformStatistics;
import tn.esprit.floorlight.admin.domain.StatisticsReadings;
import tn.esprit.floorlight.admin.domain.StatisticsReadings.Snapshot;

/**
 * Statistiques globales (ADM-11) d'une période de jours UTC, jour en cours compris : clients
 * actifs, ordres, volumes, instruments les plus traités, alertes, usage des modules, et la
 * répartition des rendements des clients au cours du moment (F-ADM-01).
 */
@Service
public class PlatformStatisticsService {

    static final int MAX_DAYS = 180;
    static final int TOP_INSTRUMENTS = 10;

    private final StatisticsReadings readings;
    private final ClientPerformanceService performances;
    private final Clock clock;

    PlatformStatisticsService(StatisticsReadings readings, ClientPerformanceService performances, Clock clock) {
        this.readings = readings;
        this.performances = performances;
        this.clock = clock;
    }

    public PlatformStatistics statistics(int days, ClientPopulation population) {
        int period = Math.clamp(days, 1, MAX_DAYS);
        Instant now = clock.instant();
        LocalDate lastDay = LocalDate.ofInstant(now, ZoneOffset.UTC);
        LocalDate firstDay = lastDay.minusDays(period - 1L);
        Snapshot snapshot = readings.read(
                firstDay.atStartOfDay(ZoneOffset.UTC).toInstant(), now, demoFilter(population), TOP_INSTRUMENTS);
        List<ClientPerformance> clients = performances.clients(population);
        return new PlatformStatistics(
                firstDay,
                lastDay,
                snapshot.activeClients(),
                DayActivities.of(firstDay, lastDay, snapshot.activeClientsByDay(), snapshot.ordersByDay()),
                snapshot.volumes(),
                CurrencyVolume.totalsOf(snapshot.volumes()),
                snapshot.topInstruments(),
                snapshot.riskAlerts(),
                moduleUsage(snapshot.auditedActions()),
                PerformanceDistribution.of(clients.stream()
                        .map(ClientPerformance::returnRatio)
                        .filter(Objects::nonNull)
                        .toList()),
                snapshot.closedUntil());
    }

    /** Les actions du journal rangées par module, du plus utilisé au moins utilisé. */
    static List<ModuleUsage> moduleUsage(Map<String, Long> auditedActions) {
        Map<PlatformModule, Long> byModule = new EnumMap<>(PlatformModule.class);
        auditedActions.forEach((action, count) -> byModule.merge(PlatformModule.ofAction(action), count, Long::sum));
        return byModule.entrySet().stream()
                .map(entry -> new ModuleUsage(entry.getKey(), entry.getValue()))
                .sorted(Comparator.comparingLong(ModuleUsage::actions).reversed())
                .toList();
    }

    /** Tous les clients ({@code null}), les seuls clients de démonstration, ou les seuls vrais. */
    private static Boolean demoFilter(ClientPopulation population) {
        return switch (population) {
            case ALL -> null;
            case REAL -> Boolean.FALSE;
            case DEMO -> Boolean.TRUE;
        };
    }
}

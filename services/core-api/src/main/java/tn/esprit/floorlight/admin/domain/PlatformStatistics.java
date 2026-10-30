package tn.esprit.floorlight.admin.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * Les statistiques globales d'une période de jours UTC (ADM-11).
 *
 * @param closedUntil les jours avant cet instant viennent des vues rafraîchies chaque nuit ; la
 *     suite est calculée à la demande
 */
public record PlatformStatistics(
        LocalDate firstDay,
        LocalDate lastDay,
        ActiveClients activeClients,
        List<DayActivity> days,
        List<DayVolume> volumes,
        List<CurrencyVolume> tradedByCurrency,
        List<InstrumentActivity> topInstruments,
        List<AlertCount> riskAlerts,
        List<ModuleUsage> moduleUsage,
        List<PerformanceBucket> performance,
        Instant closedUntil) {

    public PlatformStatistics {
        days = List.copyOf(days);
        volumes = List.copyOf(volumes);
        tradedByCurrency = List.copyOf(tradedByCurrency);
        topInstruments = List.copyOf(topInstruments);
        riskAlerts = List.copyOf(riskAlerts);
        moduleUsage = List.copyOf(moduleUsage);
        performance = List.copyOf(performance);
    }
}

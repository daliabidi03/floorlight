package tn.esprit.floorlight.admin.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import tn.esprit.floorlight.admin.domain.ActiveClients;
import tn.esprit.floorlight.admin.domain.AlertCount;
import tn.esprit.floorlight.admin.domain.ClientPopulation;
import tn.esprit.floorlight.admin.domain.CurrencyVolume;
import tn.esprit.floorlight.admin.domain.DayActivity;
import tn.esprit.floorlight.admin.domain.DayVolume;
import tn.esprit.floorlight.admin.domain.InstrumentActivity;
import tn.esprit.floorlight.admin.domain.ModuleUsage;
import tn.esprit.floorlight.admin.domain.PerformanceBucket;
import tn.esprit.floorlight.admin.domain.PlatformModule;
import tn.esprit.floorlight.admin.domain.PlatformStatistics;

/** Contrats de l'écran « Statistiques » (ADM-11) : montants en texte décimal, jours UTC. */
final class StatisticsContracts {

    private StatisticsContracts() {}

    record ActiveClientsResponse(long today, long last7Days, long last30Days) {

        static ActiveClientsResponse of(ActiveClients clients) {
            return new ActiveClientsResponse(clients.today(), clients.last7Days(), clients.last30Days());
        }
    }

    record DayActivityResponse(
            @Schema(description = "Jour UTC", example = "2026-10-29")
            LocalDate day,

            @Schema(description = "Clients avec au moins une action au journal ce jour-là")
            long activeClients,

            long ordersPlaced,
            long ordersFilled,
            long ordersPartiallyFilled,
            long ordersPending,
            long ordersCancelled,
            long ordersRejected,
            long ordersExpired) {

        static DayActivityResponse of(DayActivity day) {
            return new DayActivityResponse(
                    day.day(),
                    day.activeClients(),
                    day.ordersPlaced(),
                    day.ordersFilled(),
                    day.ordersPartiallyFilled(),
                    day.ordersPending(),
                    day.ordersCancelled(),
                    day.ordersRejected(),
                    day.ordersExpired());
        }
    }

    record DayVolumeResponse(
            LocalDate day,
            @Schema(example = "USD") String currency,
            long executions,
            @Schema(example = "125000.50") String notional) {

        static DayVolumeResponse of(DayVolume volume) {
            return new DayVolumeResponse(
                    volume.day(),
                    volume.currency(),
                    volume.executions(),
                    volume.notional().toPlainString());
        }
    }

    record CurrencyVolumeResponse(@Schema(example = "EUR") String currency, long executions, String notional) {

        static CurrencyVolumeResponse of(CurrencyVolume volume) {
            return new CurrencyVolumeResponse(
                    volume.currency(), volume.executions(), volume.notional().toPlainString());
        }
    }

    record InstrumentActivityResponse(String symbol, String currency, long executions, String notional) {

        static InstrumentActivityResponse of(InstrumentActivity activity) {
            return new InstrumentActivityResponse(
                    activity.symbol(),
                    activity.currency(),
                    activity.executions(),
                    activity.notional().toPlainString());
        }
    }

    record AlertCountResponse(
            @Schema(example = "MAX_POSITION_WEIGHT") String kind, long opened) {

        static AlertCountResponse of(AlertCount count) {
            return new AlertCountResponse(count.kind(), count.opened());
        }
    }

    record ModuleUsageResponse(PlatformModule module, long actions) {

        static ModuleUsageResponse of(ModuleUsage usage) {
            return new ModuleUsageResponse(usage.module(), usage.actions());
        }
    }

    record PerformanceBucketResponse(
            @Schema(description = "Borne basse comprise ; absente pour la première tranche", nullable = true)
            String from,

            @Schema(description = "Borne haute exclue ; absente pour la dernière tranche", nullable = true)
            String to,

            long clients) {

        static PerformanceBucketResponse of(PerformanceBucket bucket) {
            return new PerformanceBucketResponse(plain(bucket.from()), plain(bucket.to()), bucket.clients());
        }
    }

    record StatisticsResponse(
            @Schema(description = "Premier jour UTC de la période")
            LocalDate firstDay,

            @Schema(description = "Dernier jour UTC de la période : aujourd'hui")
            LocalDate lastDay,

            ClientPopulation population,
            ActiveClientsResponse activeClients,
            List<DayActivityResponse> days,
            List<DayVolumeResponse> volumes,

            @Schema(description = "Montants de la période, devise par devise")
            List<CurrencyVolumeResponse> tradedByCurrency,

            List<InstrumentActivityResponse> topInstruments,
            List<AlertCountResponse> riskAlerts,
            List<ModuleUsageResponse> moduleUsage,

            @Schema(description = "Répartition des clients par rendement, au cours du moment (F-ADM-01)")
            List<PerformanceBucketResponse> performance,

            @Schema(
                    description =
                            "Jours clos avant cet instant (vues rafraîchies chaque nuit) ; la suite est calculée à la demande")
            Instant closedUntil,

            Instant computedAt) {

        static StatisticsResponse of(PlatformStatistics statistics, ClientPopulation population, Instant computedAt) {
            return new StatisticsResponse(
                    statistics.firstDay(),
                    statistics.lastDay(),
                    population,
                    ActiveClientsResponse.of(statistics.activeClients()),
                    statistics.days().stream().map(DayActivityResponse::of).toList(),
                    statistics.volumes().stream().map(DayVolumeResponse::of).toList(),
                    statistics.tradedByCurrency().stream()
                            .map(CurrencyVolumeResponse::of)
                            .toList(),
                    statistics.topInstruments().stream()
                            .map(InstrumentActivityResponse::of)
                            .toList(),
                    statistics.riskAlerts().stream().map(AlertCountResponse::of).toList(),
                    statistics.moduleUsage().stream()
                            .map(ModuleUsageResponse::of)
                            .toList(),
                    statistics.performance().stream()
                            .map(PerformanceBucketResponse::of)
                            .toList(),
                    statistics.closedUntil(),
                    computedAt);
        }
    }

    private static String plain(BigDecimal value) {
        return value == null ? null : value.toPlainString();
    }
}

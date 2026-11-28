package tn.esprit.floorlight.admin.application;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.dao.DataAccessException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.admin.domain.StatisticsReadings;

/**
 * Range les jours clos dans les vues des statistiques (ADM-11, ADR-019) : au démarrage (après un
 * rejeu de démonstration, core-api redémarre), puis dès qu'un jour UTC s'est terminé depuis le
 * dernier rafraîchissement.
 *
 * <p>Une vérification toutes les cinq minutes, plutôt qu'un rendez-vous à heure fixe (ADR-109
 * D22) : l'heure fixe de la nuit est manquée quand la machine dort ou quand core-api est arrêté, et
 * les jours clos restaient alors en retard d'un jour jusqu'à la nuit suivante (28/11/2026).
 */
@Component
class DailyStatisticsRefresh {

    private static final Logger LOGGER = LoggerFactory.getLogger(DailyStatisticsRefresh.class);
    private static final long CHECK_EVERY_MINUTES = 5;

    private final StatisticsReadings readings;
    private final Clock clock;

    DailyStatisticsRefresh(StatisticsReadings readings, Clock clock) {
        this.readings = readings;
        this.clock = clock;
    }

    /**
     * Un échec n'arrête pas core-api : les statistiques restent justes, la partie calculée à la
     * demande repart simplement de la limite du dernier rafraîchissement réussi.
     */
    @EventListener(ApplicationReadyEvent.class)
    void refreshClosedDays() {
        try {
            readings.refreshClosedDays();
            LOGGER.atInfo().log("Statistiques des jours clos rafraîchies");
        } catch (DataAccessException refused) {
            LOGGER.atError()
                    .setCause(refused)
                    .log("Statistiques des jours clos non rafraîchies : la suite est calculée à la demande");
        }
    }

    /** Rafraîchit seulement si la limite est avant le début du jour UTC courant. */
    @Scheduled(initialDelay = CHECK_EVERY_MINUTES, fixedDelay = CHECK_EVERY_MINUTES, timeUnit = TimeUnit.MINUTES)
    void refreshIfADayHasClosed() {
        Instant startOfToday = LocalDate.now(clock).atStartOfDay(ZoneOffset.UTC).toInstant();
        try {
            if (readings.closedUntil().isBefore(startOfToday)) {
                refreshClosedDays();
            }
        } catch (DataAccessException unreadable) {
            LOGGER.atError()
                    .setCause(unreadable)
                    .log("Limite des jours clos illisible : nouvelle vérification dans cinq minutes");
        }
    }
}

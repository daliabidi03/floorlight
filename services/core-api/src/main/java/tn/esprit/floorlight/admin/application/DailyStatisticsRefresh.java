package tn.esprit.floorlight.admin.application;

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
 * rejeu de démonstration, core-api redémarre) puis chaque nuit, juste après minuit UTC.
 */
@Component
class DailyStatisticsRefresh {

    private static final Logger LOGGER = LoggerFactory.getLogger(DailyStatisticsRefresh.class);

    private final StatisticsReadings readings;

    DailyStatisticsRefresh(StatisticsReadings readings) {
        this.readings = readings;
    }

    /**
     * Un échec n'arrête pas core-api : les statistiques restent justes, la partie calculée à la
     * demande repart simplement de la limite du dernier rafraîchissement réussi.
     */
    @EventListener(ApplicationReadyEvent.class)
    @Scheduled(cron = "${floorlight.statistics.refresh-cron:0 10 0 * * *}", zone = "UTC")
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
}

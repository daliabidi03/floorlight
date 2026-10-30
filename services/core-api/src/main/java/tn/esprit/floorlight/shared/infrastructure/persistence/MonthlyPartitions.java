package tn.esprit.floorlight.shared.infrastructure.persistence;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Partitions mensuelles des exécutions et du journal d'audit (ADR-018 D2) : les mois à venir sont
 * créés d'avance, au démarrage puis chaque nuit. Une ligne d'un mois sans partition irait dans la
 * partition par défaut, que la supervision surveille.
 */
@Component
class MonthlyPartitions {

    /** Mois créés d'avance : trois mois de marge si la tâche cessait de tourner. */
    static final int MONTHS_AHEAD = 3;

    private static final Logger LOGGER = LoggerFactory.getLogger(MonthlyPartitions.class);

    private final JdbcClient jdbc;
    private final Clock clock;

    MonthlyPartitions(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Scheduled(cron = "${floorlight.database.partition-cron:0 5 0 * * *}", zone = "UTC")
    void createUpcomingMonths() {
        LocalDate through = LocalDate.ofInstant(clock.instant(), ZoneOffset.UTC).plusMonths(MONTHS_AHEAD);
        int created = jdbc.sql("SELECT core.extend_monthly_partitions(:through)")
                .param("through", through)
                .query(Integer.class)
                .single();
        if (created > 0) {
            LOGGER.atInfo()
                    .addKeyValue("created", created)
                    .addKeyValue("through", through)
                    .log("Partitions mensuelles créées");
        }
    }
}

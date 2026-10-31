package tn.esprit.floorlight.shared.infrastructure.persistence;

import java.time.Clock;
import java.time.Duration;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;

/**
 * Rétention des événements internes (ADR-018 D7, décision du 31/10/2026) : chaque nuit, les
 * publications d'événements de Spring Modulith traitées depuis plus de 7 jours sont effacées. Elles
 * ne gardent que la trace technique d'un effet déjà produit ; aucune n'est une donnée métier ni une
 * trace d'audit. Une publication non traitée (sans date de fin) n'est jamais effacée : elle sera
 * rejouée. L'effacement est inscrit au journal d'audit, qui, lui, n'est jamais touché.
 */
@Component
class CompletedEventPurge {

    static final String TARGET_TABLE = "event_publication";
    private static final Logger LOGGER = LoggerFactory.getLogger(CompletedEventPurge.class);

    private final JdbcClient jdbc;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final Duration retention;

    CompletedEventPurge(
            JdbcClient jdbc,
            ApplicationEventPublisher events,
            Clock clock,
            @Value("${floorlight.retention.completed-events:7d}") Duration retention) {
        this.jdbc = jdbc;
        this.events = events;
        this.clock = clock;
        this.retention = retention;
    }

    /** @return le nombre de publications effacées */
    @Scheduled(cron = "${floorlight.retention.cron:0 20 0 * * *}", zone = "UTC")
    @Transactional
    int purge() {
        int deleted = jdbc.sql("DELETE FROM core.event_publication WHERE completion_date < :limit")
                .param("limit", clock.instant().minus(retention).atOffset(ZoneOffset.UTC))
                .update();
        LOGGER.atInfo()
                .addKeyValue("deleted", deleted)
                .addKeyValue("retentionDays", retention.toDays())
                .log("Événements internes traités effacés");
        if (deleted > 0) {
            events.publishEvent(new AuditableAction(
                    null,
                    Set.of(),
                    AuditAction.TECHNICAL_DATA_PURGED,
                    "TABLE",
                    TARGET_TABLE,
                    Map.of("rows", String.valueOf(deleted), "retentionDays", String.valueOf(retention.toDays()))));
        }
        return deleted;
    }
}

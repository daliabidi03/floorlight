package tn.esprit.floorlight.identity.application;

import java.time.Clock;
import java.time.Duration;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.RefreshTokens;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;

/**
 * Rétention des sessions (ADR-018 D7, décision du 31/10/2026) : chaque nuit, les jetons de
 * rafraîchissement expirés depuis plus de 30 jours sont effacés. Ils ne servent plus à rien : un
 * jeton expiré est refusé, et sa famille n'a plus de jeton vivant à révoquer. L'effacement est
 * inscrit au journal d'audit, qui, lui, n'est jamais touché.
 */
@Component
public class ExpiredSessionPurge {

    static final String TARGET_TABLE = "refresh_tokens";
    private static final Logger LOGGER = LoggerFactory.getLogger(ExpiredSessionPurge.class);

    private final RefreshTokens refreshTokens;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final Duration retention;

    ExpiredSessionPurge(
            RefreshTokens refreshTokens,
            ApplicationEventPublisher events,
            Clock clock,
            @Value("${floorlight.retention.expired-sessions:30d}") Duration retention) {
        this.refreshTokens = refreshTokens;
        this.events = events;
        this.clock = clock;
        this.retention = retention;
    }

    /** @return le nombre de jetons effacés */
    @Scheduled(cron = "${floorlight.retention.cron:0 20 0 * * *}", zone = "UTC")
    @Transactional
    public int purge() {
        int deleted = refreshTokens.deleteExpiredBefore(clock.instant().minus(retention));
        LOGGER.atInfo()
                .addKeyValue("deleted", deleted)
                .addKeyValue("retentionDays", retention.toDays())
                .log("Jetons de rafraîchissement expirés effacés");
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

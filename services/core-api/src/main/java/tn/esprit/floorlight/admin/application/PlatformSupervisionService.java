package tn.esprit.floorlight.admin.application;

import java.time.Clock;
import java.time.Instant;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.admin.domain.DataSourcesHealth;
import tn.esprit.floorlight.admin.domain.DatabaseInspector;
import tn.esprit.floorlight.admin.domain.FeedHeartbeatsSource;
import tn.esprit.floorlight.admin.domain.PlatformMetricsSource;
import tn.esprit.floorlight.admin.domain.PlatformSupervision;

/**
 * Supervision de la plateforme (ADM-12, NFR-05) : disponibilité, erreurs et latence de chaque
 * service (Prometheus), état des sources de données (fil des prix, fournisseurs, actualités),
 * requêtes les plus coûteuses et partitions par défaut de la base (ADR-018).
 */
@Service
public class PlatformSupervisionService {

    static final int SLOW_QUERY_COUNT = 5;

    private final PlatformMetricsSource metrics;
    private final FeedHeartbeatsSource heartbeats;
    private final DatabaseInspector database;
    private final Clock clock;

    PlatformSupervisionService(
            PlatformMetricsSource metrics, FeedHeartbeatsSource heartbeats, DatabaseInspector database, Clock clock) {
        this.metrics = metrics;
        this.heartbeats = heartbeats;
        this.database = database;
        this.clock = clock;
    }

    public PlatformSupervision supervision() {
        Instant now = clock.instant();
        return new PlatformSupervision(
                metrics.read().orElse(null),
                DataSourcesHealth.of(heartbeats.read(), now),
                database.inspect(SLOW_QUERY_COUNT),
                now);
    }
}

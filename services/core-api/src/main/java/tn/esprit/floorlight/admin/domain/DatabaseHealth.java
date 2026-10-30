package tn.esprit.floorlight.admin.domain;

import java.util.List;

/**
 * La base de core-api vue par la supervision (ADM-12, ADR-018).
 *
 * @param slowQueries les requêtes qui ont pris le plus de temps depuis la dernière remise à zéro
 *     du suivi ; vide si le suivi des requêtes (pg_stat_statements) n'est pas disponible
 * @param isQueryTrackingAvailable faux sans pg_stat_statements (ou sans droit de le lire)
 * @param defaultPartitionRows lignes de chaque partition par défaut, qui doit rester vide (ADR-018 D4)
 */
public record DatabaseHealth(
        long sizeBytes,
        boolean isQueryTrackingAvailable,
        List<SlowQuery> slowQueries,
        List<PartitionRows> defaultPartitionRows) {

    public DatabaseHealth {
        slowQueries = List.copyOf(slowQueries);
        defaultPartitionRows = List.copyOf(defaultPartitionRows);
    }

    /** @param query le texte normalisé de la requête (sans valeurs), raccourci */
    public record SlowQuery(
            String role,
            long calls,
            double meanMilliseconds,
            double maxMilliseconds,
            double totalMilliseconds,
            String query) {}

    public record PartitionRows(String partition, long rows) {}
}

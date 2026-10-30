package tn.esprit.floorlight.admin.domain;

/**
 * Ce que Prometheus mesure d'un service (ADM-12, NFR-05) ; une mesure absente est nulle (le
 * service n'a encore rien reçu, ou il n'expose pas cet histogramme).
 *
 * @param availability24h part des relevés des dernières 24 h où le service répondait (0 à 1)
 * @param errorRatio part des réponses 5xx sur 5 minutes (0 à 1)
 * @param p95LatencySeconds 95e centile de la durée des requêtes sur 5 minutes
 */
public record ServiceMetrics(
        String job,
        boolean isUp,
        Double availability24h,
        Double requestsPerSecond,
        Double errorRatio,
        Double p95LatencySeconds) {}

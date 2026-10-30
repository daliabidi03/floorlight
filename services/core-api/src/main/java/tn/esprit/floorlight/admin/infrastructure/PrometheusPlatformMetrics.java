package tn.esprit.floorlight.admin.infrastructure;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeSet;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tn.esprit.floorlight.admin.domain.PlatformMetrics;
import tn.esprit.floorlight.admin.domain.PlatformMetricsSource;
import tn.esprit.floorlight.admin.domain.ServiceMetrics;
import tools.jackson.databind.JsonNode;

/**
 * Les mesures des services lues dans Prometheus (ADM-12, NFR-05), les mêmes que le tableau Grafana
 * « Santé de la plateforme » : disponibilité, débit, erreurs 5xx et 95e centile de la latence.
 */
@Component
class PrometheusPlatformMetrics implements PlatformMetricsSource {

    /** Requêtes des utilisateurs : ni la santé ni la collecte des métriques elles-mêmes. */
    private static final String REQUESTS = "{uri!~\"/actuator.*|/metrics.*\"}";

    static final String UP = "up{job!=\"prometheus\"}";
    static final String AVAILABILITY_24H = "avg_over_time(up{job!=\"prometheus\"}[24h])";
    static final String REQUESTS_PER_SECOND =
            "sum by (job) (rate(http_server_requests_seconds_count" + REQUESTS + "[5m]))";
    /**
     * Part des 5xx ; un service sans aucune série 5xx compte zéro erreur (« or 0 × débit »), et un
     * service sans requête n'a pas de part (0 / 0, absent).
     */
    static final String ERROR_RATIO = "(sum by (job) (rate(http_server_requests_seconds_count{status=~\"5..\","
            + "uri!~\"/actuator.*|/metrics.*\"}[5m])) or 0 * " + REQUESTS_PER_SECOND + ") / "
            + REQUESTS_PER_SECOND;

    static final String P95_LATENCY = "histogram_quantile(0.95, sum by (job, le) "
            + "(rate(http_server_requests_seconds_bucket" + REQUESTS + "[5m])))";
    /** Règle enregistrée (infra/prometheus/rules.yml) : l'API au gateway, comme le navigateur la vit. */
    static final String API_P95_LATENCY = "floorlight:api_latency_seconds:p95_5m";

    private static final Logger LOGGER = LoggerFactory.getLogger(PrometheusPlatformMetrics.class);

    private final RestClient client;

    PrometheusPlatformMetrics(@Qualifier("prometheusRestClient") RestClient client) {
        this.client = client;
    }

    @Override
    public Optional<PlatformMetrics> read() {
        try {
            Map<String, Double> up = byJob(UP);
            Map<String, Double> availability = byJob(AVAILABILITY_24H);
            Map<String, Double> rate = byJob(REQUESTS_PER_SECOND);
            Map<String, Double> errors = byJob(ERROR_RATIO);
            Map<String, Double> latency = byJob(P95_LATENCY);
            List<ServiceMetrics> services = new TreeSet<>(up.keySet())
                    .stream()
                            .map(job -> new ServiceMetrics(
                                    job,
                                    Double.valueOf(1).equals(up.get(job)),
                                    availability.get(job),
                                    rate.get(job),
                                    errors.get(job),
                                    latency.get(job)))
                            .toList();
            Double apiLatency =
                    byJob(API_P95_LATENCY).values().stream().findFirst().orElse(null);
            return Optional.of(new PlatformMetrics(services, apiLatency));
        } catch (RestClientException unavailable) {
            LOGGER.atWarn()
                    .addKeyValue("error", unavailable.getClass().getSimpleName())
                    .log("Prometheus ne répond pas : mesures des services indisponibles");
            return Optional.empty();
        }
    }

    /** Un vecteur instantané : la valeur de chaque série, par service ; « NaN » (aucune requête) est nul. */
    private Map<String, Double> byJob(String query) {
        JsonNode body = client.get()
                .uri("/api/v1/query?query={query}", query)
                .retrieve()
                .body(JsonNode.class);
        Map<String, Double> values = new HashMap<>();
        if (body == null) {
            return values;
        }
        for (JsonNode series : body.path("data").path("result")) {
            String value = series.path("value").path(1).asString();
            String job = series.path("metric").path("job").asString("");
            if (!"NaN".equals(value) && !value.isEmpty()) {
                values.put(job, Double.valueOf(value));
            }
        }
        return values;
    }
}

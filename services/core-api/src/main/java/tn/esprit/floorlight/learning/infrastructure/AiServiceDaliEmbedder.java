package tn.esprit.floorlight.learning.infrastructure;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tn.esprit.floorlight.learning.domain.DaliEmbedder;

/**
 * Les vecteurs de sens de Dali, calculés par ai-service (ADR-078 D2) sur le réseau Docker interne,
 * avec le jeton de service (ADR-002 D10). Deux délais : court pour une question (la réponse ne
 * l'attend pas longtemps), long pour les lots de passages calculés au démarrage. Une panne : rien,
 * et Dali cherche par les mots seuls.
 */
@Component
class AiServiceDaliEmbedder implements DaliEmbedder {

    private static final Logger LOGGER = LoggerFactory.getLogger(AiServiceDaliEmbedder.class);
    private static final String ROUTE = "/internal/v1/embeddings";
    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(2);

    private final RestClient queries;
    private final RestClient batches;
    private final String serviceToken;

    AiServiceDaliEmbedder(
            @Value("${floorlight.dali.embeddings.url:http://ai-service:8000}") String baseUrl,
            @Value("${floorlight.dali.embeddings.query-timeout:2s}") Duration queryTimeout,
            @Value("${floorlight.dali.embeddings.batch-timeout:120s}") Duration batchTimeout,
            @Value("${floorlight.security.internal-api-token:}") String serviceToken) {
        this.queries = clientOf(baseUrl, queryTimeout);
        this.batches = clientOf(baseUrl, batchTimeout);
        this.serviceToken = serviceToken;
    }

    record EmbeddingRequest(List<String> texts, String purpose) {}

    record EmbeddingResponse(String model, String revision, int dimensions, List<List<Double>> vectors) {}

    @Override
    public Optional<List<float[]>> passages(List<String> texts) {
        return call(batches, texts, "passage");
    }

    @Override
    public Optional<float[]> query(String text) {
        return call(queries, List.of(text), "query").map(List::getFirst);
    }

    private Optional<List<float[]>> call(RestClient client, List<String> texts, String purpose) {
        try {
            EmbeddingResponse response = client.post()
                    .uri(ROUTE)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + serviceToken)
                    .body(new EmbeddingRequest(texts, purpose))
                    .retrieve()
                    .body(EmbeddingResponse.class);
            if (response == null
                    || response.vectors() == null
                    || response.vectors().size() != texts.size()) {
                return Optional.empty();
            }
            return Optional.of(response.vectors().stream()
                    .map(AiServiceDaliEmbedder::floats)
                    .toList());
        } catch (RestClientException failure) {
            // Dali cherche alors par les mots seuls : la panne d'ai-service n'est pas celle de Dali
            LOGGER.warn(
                    "vecteurs de sens de Dali indisponibles : {}",
                    failure.getClass().getSimpleName());
            return Optional.empty();
        }
    }

    private static float[] floats(List<Double> values) {
        float[] vector = new float[values.size()];
        for (int index = 0; index < vector.length; index++) {
            vector[index] = values.get(index).floatValue();
        }
        return vector;
    }

    private static RestClient clientOf(String baseUrl, Duration readTimeout) {
        // HTTP/1.1 : en clair, le client Java tente sinon de passer en HTTP/2 (« Upgrade: h2c »), ce que
        // le serveur d'ai-service (uvicorn) refuse par un 400 (vu le 14/11/2026, comme pour market-engine)
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(CONNECT_TIMEOUT)
                .build());
        factory.setReadTimeout(readTimeout);
        return RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }
}

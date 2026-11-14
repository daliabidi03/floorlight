package tn.esprit.floorlight.learning.infrastructure;

import com.fasterxml.jackson.annotation.JsonProperty;
import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerConfig;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tn.esprit.floorlight.learning.domain.DaliPrompt;
import tn.esprit.floorlight.learning.domain.DaliWriter;

/**
 * Le modèle de rédaction de Dali par l'API « chat completions » qu'exposent Groq (service gratuit
 * avec une clé) comme Ollama (modèle local) : une seule classe pour les deux, choisis dans
 * {@code .env} (ADR-074). Sans adresse ou sans modèle, il est éteint. Une réponse lente, une
 * erreur ou un quota atteint : rien, et le moteur du site répond seul ; après plusieurs échecs, le
 * disjoncteur coupe les appels une minute.
 */
@Component
class OpenAiCompatibleDaliWriter implements DaliWriter {

    private static final Logger LOGGER = LoggerFactory.getLogger(OpenAiCompatibleDaliWriter.class);
    private static final double TEMPERATURE = 0.2;
    private static final int MAX_TOKENS = 300;
    private static final Duration OPEN_STATE = Duration.ofMinutes(1);

    private final String model;
    private final String apiKey;
    private final RestClient client;
    private final CircuitBreaker circuitBreaker = CircuitBreaker.of(
            "dali-writer",
            CircuitBreakerConfig.custom()
                    .failureRateThreshold(50)
                    .slidingWindowSize(6)
                    .minimumNumberOfCalls(3)
                    .waitDurationInOpenState(OPEN_STATE)
                    .build());

    OpenAiCompatibleDaliWriter(
            @Value("${floorlight.dali.model.base-url:}") String baseUrl,
            @Value("${floorlight.dali.model.name:}") String model,
            @Value("${floorlight.dali.model.api-key:}") String apiKey,
            @Value("${floorlight.dali.model.timeout:6s}") Duration timeout) {
        this.model = model;
        this.apiKey = apiKey;
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(timeout).build());
        factory.setReadTimeout(timeout);
        this.client = baseUrl.isBlank()
                ? null
                : RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    record Message(String role, String content) {}

    record ChatRequest(
            String model,
            List<Message> messages,
            double temperature,
            @JsonProperty("max_tokens") int maxTokens) {}

    record Choice(Message message) {}

    record ChatResponse(List<Choice> choices) {}

    @Override
    public boolean isEnabled() {
        return client != null && !model.isBlank();
    }

    @Override
    public Optional<String> write(DaliPrompt.Request request) {
        if (!isEnabled()) {
            return Optional.empty();
        }
        ChatRequest body = new ChatRequest(
                model,
                List.of(new Message("system", request.system()), new Message("user", request.user())),
                TEMPERATURE,
                MAX_TOKENS);
        Supplier<ChatResponse> call = () -> client.post()
                .uri("/chat/completions")
                .headers(headers -> {
                    if (!apiKey.isBlank()) {
                        headers.set(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey);
                    }
                })
                .body(body)
                .retrieve()
                .body(ChatResponse.class);
        try {
            ChatResponse response =
                    CircuitBreaker.decorateSupplier(circuitBreaker, call).get();
            return Optional.ofNullable(response)
                    .map(ChatResponse::choices)
                    .filter(choices -> !choices.isEmpty())
                    .map(choices -> choices.getFirst().message().content());
        } catch (RestClientException | CallNotPermittedException failure) {
            // Le moteur du site répond seul : la panne du modèle n'est pas celle de Dali
            LOGGER.warn(
                    "modèle de rédaction de Dali indisponible : {}",
                    failure.getClass().getSimpleName());
            return Optional.empty();
        }
    }
}

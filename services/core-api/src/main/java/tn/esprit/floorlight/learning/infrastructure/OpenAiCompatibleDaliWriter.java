package tn.esprit.floorlight.learning.infrastructure;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerConfig;
import java.net.http.HttpClient;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tn.esprit.floorlight.learning.domain.DaliModelProvider;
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
    private static final Duration OPEN_STATE = Duration.ofMinutes(1);
    /** Un quota atteint sans durée annoncée : le modèle se repose une minute (EXT-117). */
    private static final Duration DEFAULT_REST = Duration.ofMinutes(1);
    /** Au plus une journée : le quota quotidien de Groq se renouvelle sur 24 heures. */
    private static final Duration LONGEST_REST = Duration.ofDays(1);

    private final List<String> models;
    private final String apiKey;
    private final Clock clock;
    /** Le modèle au bout de son quota, jusqu'à quand : on ne le rappelle pas avant (EXT-117). */
    private final Map<String, Instant> restingUntil = new ConcurrentHashMap<>();
    /** La mesure finale (EXT-120) : chaque réponse enregistrée, si un fichier est donné. */
    private final DaliModelRecording recording;

    private final RestClient client;
    private final Optional<DaliModelProvider> provider;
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
            @Value("${floorlight.dali.model.timeout:6s}") Duration timeout,
            @Value("${floorlight.dali.model.record-file:}") String recordFile,
            Clock clock) {
        this.clock = clock;
        this.recording = DaliModelRecording.to(recordFile);
        this.models = Arrays.stream(model.split(","))
                .map(String::strip)
                .filter(name -> !name.isEmpty())
                .toList();
        this.apiKey = apiKey;
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(timeout).build());
        factory.setReadTimeout(timeout);
        this.client = baseUrl.isBlank()
                ? null
                : RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
        this.provider = DaliModelProvider.ofBaseUrl(baseUrl);
    }

    record Message(String role, String content) {}

    /** Le mode JSON du fournisseur : la réponse est un objet JSON valide (ADR-078 D7). */
    record ResponseFormat(String type) {

        static final ResponseFormat JSON = new ResponseFormat("json_object");
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    record ChatRequest(
            String model,
            List<Message> messages,
            double temperature,
            // La place de la réponse : un modèle qui raisonne (gpt-oss) y écrit d'abord son
            // raisonnement ; à 300, il ne restait rien pour la derja (mesuré le 14/11/2026)
            @JsonProperty("max_tokens") int maxTokens,
            @JsonProperty("response_format") ResponseFormat responseFormat) {}

    record Choice(Message message) {}

    record ChatResponse(List<Choice> choices) {}

    @Override
    public boolean isEnabled() {
        return client != null && !models.isEmpty();
    }

    @Override
    public Optional<DaliModelProvider> provider() {
        return isEnabled() ? provider : Optional.empty();
    }

    @Override
    public List<ModelState> modelStates() {
        if (!isEnabled()) {
            return List.of();
        }
        Instant now = clock.instant();
        return models.stream()
                .map(name -> {
                    Instant until = restingUntil.get(name);
                    return new ModelState(name, until != null && until.isAfter(now) ? until : null);
                })
                .toList();
    }

    /**
     * La réponse du premier modèle de la liste qui en donne une : un modèle retiré, au bout de son
     * quota (chaque modèle a le sien) ou muet laisse la place au suivant. Tous en échec : rien, et
     * le moteur du site répond seul ; après plusieurs échecs, le disjoncteur coupe une minute.
     */
    @Override
    public Optional<String> write(DaliPrompt.Request request) {
        if (!isEnabled()) {
            return Optional.empty();
        }
        try {
            return CircuitBreaker.decorateSupplier(circuitBreaker, () -> firstAnswer(request))
                    .get();
        } catch (RestClientException | CallNotPermittedException failure) {
            // Le moteur du site répond seul : la panne du modèle n'est pas celle de Dali
            LOGGER.warn(
                    "modèle de rédaction de Dali indisponible : {}",
                    failure.getClass().getSimpleName());
            return Optional.empty();
        }
    }

    private Optional<String> firstAnswer(DaliPrompt.Request request) {
        RestClientException lastFailure = null;
        for (String model : models) {
            // Un modèle au bout de son quota n'est pas rappelé avant l'heure qu'il a annoncée : la
            // question n'attend pas sa réponse d'erreur, et le quota du suivant sert (EXT-117)
            if (isResting(model)) {
                continue;
            }
            try {
                Instant asked = clock.instant();
                Optional<String> answer = ask(model, request);
                if (answer.isPresent()) {
                    recording.keep(request, model, Duration.between(asked, clock.instant()), answer.get());
                    return answer;
                }
            } catch (HttpClientErrorException.TooManyRequests quotaReached) {
                restingUntil.put(model, clock.instant().plus(restOf(quotaReached)));
                LOGGER.info("modèle {} au bout de son quota, au repos jusqu'à {}", model, restingUntil.get(model));
            } catch (RestClientException failure) {
                lastFailure = failure;
                LOGGER.info(
                        "modèle {} sans réponse, essai du suivant : {}",
                        model,
                        failure.getClass().getSimpleName());
            }
        }
        if (lastFailure != null) {
            throw lastFailure;
        }
        return Optional.empty();
    }

    private boolean isResting(String model) {
        Instant until = restingUntil.get(model);
        if (until == null) {
            return false;
        }
        if (!clock.instant().isBefore(until)) {
            restingUntil.remove(model, until);
            return false;
        }
        return true;
    }

    /** La durée annoncée par le fournisseur (en-tête « Retry-After », en secondes), bornée. */
    static Duration restOf(HttpClientErrorException.TooManyRequests quotaReached) {
        String announced = quotaReached.getResponseHeaders() == null
                ? null
                : quotaReached.getResponseHeaders().getFirst(HttpHeaders.RETRY_AFTER);
        if (announced == null || !announced.strip().matches("\\d+")) {
            return DEFAULT_REST;
        }
        Duration rest = Duration.ofSeconds(Long.parseLong(announced.strip()));
        return rest.compareTo(LONGEST_REST) > 0 ? LONGEST_REST : rest;
    }

    private Optional<String> ask(String model, DaliPrompt.Request request) {
        ChatRequest body = new ChatRequest(
                model,
                List.of(new Message("system", request.system()), new Message("user", request.user())),
                TEMPERATURE,
                request.maxTokens(),
                request.isJson() ? ResponseFormat.JSON : null);
        ChatResponse response = client.post()
                .uri("/chat/completions")
                .headers(headers -> {
                    if (!apiKey.isBlank()) {
                        headers.set(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey);
                    }
                })
                .body(body)
                .retrieve()
                .body(ChatResponse.class);
        return Optional.ofNullable(response)
                .map(ChatResponse::choices)
                .filter(choices -> !choices.isEmpty())
                .map(choices -> choices.getFirst().message().content())
                .filter(content -> !content.isBlank());
    }
}

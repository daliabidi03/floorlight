package tn.esprit.floorlight.commandcenter.infrastructure;

import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerConfig;
import java.net.http.HttpClient;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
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
import org.springframework.web.client.RestClientResponseException;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.AgentPreview;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.BacktestPreview;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.BankSolvency;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.PredictionPreview;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.StrategyLine;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.StressPreview;
import tn.esprit.floorlight.commandcenter.domain.MarketPulse;
import tn.esprit.floorlight.commandcenter.domain.RadarEvent.AnomalyFacts;
import tn.esprit.floorlight.commandcenter.domain.RadarEvent.NewsFacts;
import tn.esprit.floorlight.commandcenter.domain.RelayedReadings;
import tn.esprit.floorlight.shared.RequestCorrelation;
import tools.jackson.databind.JsonNode;

/**
 * Les lectures du Command Center chez market-engine, ai-service et risk-lab (ADR-110 B7) : leurs
 * routes publiques, sur le réseau Docker interne, avec le jeton de l'utilisateur. Chaque service
 * vérifie ses propres droits ; un refus (401, 403), une absence (404), une panne ou un délai dépassé
 * donnent une lecture vide. Un disjoncteur par service (50 % d'échecs sur 10 appels → 10 s sans
 * appel), comme les autres clients (CLAUDE.md §5). Les réponses sont lues champ par champ : un
 * champ de plus ne gêne pas, un champ absent reste vide.
 */
@Component
class HttpRelayedReadings implements RelayedReadings {

    /** L'en-tête de corrélation, le même que celui du gateway et de core-api. */
    static final String CORRELATION_HEADER = "X-Correlation-Id";

    private static final Logger LOGGER = LoggerFactory.getLogger(HttpRelayedReadings.class);

    static final String PULSE_PATH = "/api/v1/market/command-center/pulse";
    static final String MARKET_ANALYSES_PATH = "/api/v1/market/my-analyses";
    static final String BACKTEST_PATH = "/api/v1/market/backtests/{backtestId}";
    static final String AI_ANALYSES_PATH = "/api/v1/ai/my-analyses";
    static final String MARKET_SIGNALS_PATH = "/api/v1/ai/market-signals/{symbol}";
    static final String INSTRUMENT_SENTIMENT_PATH = "/api/v1/ai/sentiment/instruments/{symbol}";
    static final String STRESS_TESTS_PATH = "/api/v1/risk-lab/stress-tests";
    static final String STRESS_TEST_PATH = "/api/v1/risk-lab/stress-tests/{runId}";
    static final String PUBLISHED_STRESS_TESTS_PATH = "/api/v1/risk-lab/published-stress-tests";
    static final String PUBLISHED_STRESS_TEST_PATH = "/api/v1/risk-lab/published-stress-tests/{runId}";
    /** Le gabarit de l'achat-conservation dans les backtests de market-engine. */
    static final String BUY_AND_HOLD_TEMPLATE = "buy-and-hold";
    /** Le code de la ligne de l'agent dans sa comparaison (ai-service). */
    static final String AGENT_LINE = "AGENT";

    static final String BUY_AND_HOLD_LINE = "BUY_AND_HOLD";
    static final String SOLVENCY_RATIO = "SOLVENCY_RATIO";
    /** Le minimum de solvabilité de la BCT (circulaire n° 2018-06), celui de risk-lab (stress_outcome.py). */
    static final double BCT_MINIMUM_SOLVENCY = 0.10;
    /** Points d'une courbe de stratégie dans l'aperçu : assez pour sa forme. */
    static final int PREVIEW_POINTS = 40;

    static final double BASE_100 = 100.0;
    private static final int FORBIDDEN = 403;
    private static final int UNAUTHORIZED = 401;
    private static final int NOT_FOUND = 404;
    private static final int BAD_REQUEST = 400;
    private static final int UNPROCESSABLE = 422;

    private final RestClient marketEngine;
    private final RestClient aiService;
    private final RestClient riskLab;
    private final CircuitBreaker marketEngineBreaker = breaker("command-center-market-engine");
    private final CircuitBreaker aiServiceBreaker = breaker("command-center-ai-service");
    private final CircuitBreaker riskLabBreaker = breaker("command-center-risk-lab");

    HttpRelayedReadings(
            @Value("${floorlight.market-engine.url}") String marketEngineUrl,
            @Value("${floorlight.command-center.ai-service-url}") String aiServiceUrl,
            @Value("${floorlight.command-center.risk-lab-url}") String riskLabUrl,
            @Value("${floorlight.command-center.connect-timeout}") Duration connectTimeout,
            @Value("${floorlight.command-center.read-timeout}") Duration readTimeout) {
        this.marketEngine = client(marketEngineUrl, connectTimeout, readTimeout);
        this.aiService = client(aiServiceUrl, connectTimeout, readTimeout);
        this.riskLab = client(riskLabUrl, connectTimeout, readTimeout);
    }

    private static RestClient client(String baseUrl, Duration connectTimeout, Duration readTimeout) {
        // HTTP/1.1 : uvicorn reçoit sinon une demande de passage en HTTP/2 (voir MarketEngineClientConfiguration)
        HttpClient httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(connectTimeout)
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(readTimeout);
        return RestClient.builder()
                .baseUrl(baseUrl)
                .requestFactory(requestFactory)
                // L'identifiant de la requête suit l'appel : une panne se retrouve d'un journal à l'autre
                .requestInterceptor((request, body, execution) -> {
                    String correlationId = RequestCorrelation.currentId();
                    if (correlationId != null) {
                        request.getHeaders().set(CORRELATION_HEADER, correlationId);
                    }
                    return execution.execute(request, body);
                })
                .build();
    }

    private static CircuitBreaker breaker(String name) {
        return CircuitBreaker.of(
                name,
                CircuitBreakerConfig.custom()
                        .failureRateThreshold(50)
                        .slidingWindowSize(10)
                        .minimumNumberOfCalls(5)
                        .waitDurationInOpenState(Duration.ofSeconds(10))
                        // Un refus ou une absence est une réponse, pas une panne du service
                        .ignoreExceptions(RefusedReading.class)
                        .build());
    }

    /** Un service en panne, lent ou coupé par son disjoncteur : la lecture n'a pas de valeur. */
    static final class ReadingUnavailable extends RuntimeException {
        private static final long serialVersionUID = 1L;

        ReadingUnavailable(String path, RuntimeException cause) {
            super(path + " indisponible (" + cause.getClass().getSimpleName() + ")", cause);
        }
    }

    /** Un refus (401, 403) ou une absence (404) : la lecture est vide, le service répond bien. */
    private static final class RefusedReading extends RuntimeException {
        private static final long serialVersionUID = 1L;

        RefusedReading(int status) {
            super("réponse " + status);
        }
    }

    private Optional<JsonNode> get(
            RestClient client, CircuitBreaker breaker, UserToken token, String path, Object... variables) {
        Supplier<JsonNode> call = () -> {
            try {
                return client.get()
                        .uri(path, variables)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token.value())
                        .retrieve()
                        .body(JsonNode.class);
            } catch (RestClientResponseException response) {
                int status = response.getStatusCode().value();
                // Une demande refusée pour un symbole (400, 422) n'est pas une panne du service
                if (status == FORBIDDEN
                        || status == UNAUTHORIZED
                        || status == NOT_FOUND
                        || status == BAD_REQUEST
                        || status == UNPROCESSABLE) {
                    throw new RefusedReading(status);
                }
                throw response;
            }
        };
        try {
            return Optional.ofNullable(breaker.executeSupplier(call));
        } catch (RefusedReading refused) {
            LOGGER.debug("Command Center : {} refusé ou absent ({})", path, refused.getMessage());
            return Optional.empty();
        } catch (RestClientException | CallNotPermittedException unavailable) {
            // Levée, pas une valeur vide : la zone reste vide et la réponse n'est pas gardée en cache
            throw new ReadingUnavailable(path, unavailable);
        }
    }

    // --- market-engine ------------------------------------------------------------------------

    @Override
    public Optional<MarketPulse> marketPulse(UserToken token) {
        return get(marketEngine, marketEngineBreaker, token, PULSE_PATH).map(HttpRelayedReadings::pulseOf);
    }

    @Override
    public Optional<BacktestPreview> latestBacktest(UserToken token) {
        Optional<String> latestId = get(marketEngine, marketEngineBreaker, token, MARKET_ANALYSES_PATH)
                .flatMap(analyses -> latest(analyses.path("backtests"), "createdAt"))
                .flatMap(backtest -> text(backtest, "id"));
        return latestId.flatMap(id -> get(marketEngine, marketEngineBreaker, token, BACKTEST_PATH, id))
                .map(HttpRelayedReadings::backtestOf);
    }

    static MarketPulse pulseOf(JsonNode pulse) {
        JsonNode breadth = pulse.path("breadth");
        return new MarketPulse(
                instant(pulse, "measuredAt"),
                pulse.path("marketMode").asString(),
                present(pulse.path("regime"))
                        .map(regime -> new MarketPulse.Regime(
                                regime.path("direction").asString(),
                                text(regime, "strength"),
                                text(regime, "volatilityLevel"),
                                regime.path("score").asInt(),
                                number(regime, "advancingShare"),
                                number(regime, "indexTrend"),
                                number(regime, "volatility"),
                                strings(regime.path("trendSymbols")),
                                regime.path("sessions").asInt())),
                new MarketPulse.Breadth(
                        breadth.path("advancing").asInt(),
                        breadth.path("declining").asInt(),
                        breadth.path("unchanged").asInt(),
                        number(breadth, "advancingShare")),
                present(pulse.path("benchmarkVolatility"))
                        .map(volatility -> new MarketPulse.BenchmarkVolatility(
                                volatility.path("symbol").asString(),
                                volatility.path("name").asString(),
                                volatility.path("value").asDouble(),
                                LocalDate.parse(volatility.path("lastDay").asString()),
                                volatility.path("sessions").asInt(),
                                volatility.path("hasSyntheticHistory").asBoolean())),
                pulse.path("instrumentsFollowed").asInt(),
                elements(pulse.path("indices")).stream()
                        .map(index -> new MarketPulse.PulseIndex(
                                moverOf(index.path("item")),
                                elements(index.path("closes")).stream()
                                        .map(close -> new MarketPulse.Close(
                                                LocalDate.parse(
                                                        close.path("day").asString()),
                                                close.path("close").asDouble()))
                                        .toList()))
                        .toList(),
                elements(pulse.path("movers")).stream()
                        .map(HttpRelayedReadings::moverOf)
                        .toList(),
                elements(pulse.path("agenda")).stream()
                        .map(event -> new MarketPulse.AgendaEvent(
                                event.path("source").asString(),
                                event.path("zone").asString(),
                                event.path("category").asString(),
                                event.path("title").asString(),
                                LocalDate.parse(event.path("day").asString()),
                                instant(event, "startsAt"),
                                event.path("isTentative").asBoolean()))
                        .toList(),
                elements(pulse.path("agendaSources")).stream()
                        .map(HttpRelayedReadings::sourceOf)
                        .toList());
    }

    private static MarketPulse.Mover moverOf(JsonNode item) {
        return new MarketPulse.Mover(
                item.path("symbol").asString(),
                item.path("name").asString(),
                text(item, "assetClass"),
                text(item, "marketCode"),
                item.path("unit").asString(),
                text(item, "provider"),
                text(item, "providerName"),
                number(item, "lastValue"),
                text(item, "lastDay").map(LocalDate::parse),
                number(item, "changeRatio"),
                number(item, "relativeVolume"),
                item.path("hasSyntheticHistory").asBoolean(),
                elements(item.path("sources")).stream()
                        .map(HttpRelayedReadings::sourceOf)
                        .toList());
    }

    private static MarketPulse.Source sourceOf(JsonNode source) {
        return new MarketPulse.Source(
                source.path("code").asString(),
                source.path("name").asString(),
                text(source, "url"),
                source.path("licence").asString(),
                instant(source, "retrievedAt"));
    }

    static BacktestPreview backtestOf(JsonNode backtest) {
        return new BacktestPreview(
                backtest.path("id").asString(),
                backtest.path("name").asString(),
                backtest.path("symbol").asString(),
                backtest.path("currency").asString(),
                LocalDate.parse(backtest.path("firstDay").asString()),
                LocalDate.parse(backtest.path("lastDay").asString()),
                backtest.path("isSynthetic").asBoolean(),
                elements(backtest.path("strategies")).stream()
                        .map(strategy -> new StrategyLine(
                                strategy.path("name").asString(),
                                BUY_AND_HOLD_TEMPLATE.equals(
                                        strategy.path("templateId").asString()),
                                strategy.path("metrics").path("totalReturn").asDouble(),
                                baseHundred(elements(strategy.path("equity")).stream()
                                        .map(point -> point.path("value").asDouble())
                                        .toList())))
                        .toList());
    }

    /** La courbe en base 100 au départ, réduite à {@link #PREVIEW_POINTS} points pris à égale distance. */
    static List<Double> baseHundred(List<Double> values) {
        if (values.isEmpty() || values.getFirst() <= 0) {
            return List.of();
        }
        double start = values.getFirst();
        int count = Math.min(PREVIEW_POINTS, values.size());
        List<Double> points = new ArrayList<>();
        for (int index = 0; index < count; index++) {
            int source = count == 1 ? 0 : (int) Math.round((double) index * (values.size() - 1) / (count - 1));
            points.add(values.get(source) / start * BASE_100);
        }
        return List.copyOf(points);
    }

    // --- ai-service ---------------------------------------------------------------------------

    @Override
    public AiAnalyses latestAiAnalyses(UserToken token) {
        Optional<JsonNode> analyses = get(aiService, aiServiceBreaker, token, AI_ANALYSES_PATH);
        return new AiAnalyses(
                analyses.flatMap(found -> latest(found.path("predictionAnalyses"), "createdAt"))
                        .flatMap(HttpRelayedReadings::predictionOf),
                analyses.flatMap(found -> latest(found.path("agentRuns"), "computedAt"))
                        .map(HttpRelayedReadings::agentOf));
    }

    static Optional<PredictionPreview> predictionOf(JsonNode analysis) {
        JsonNode prediction = analysis.path("prediction");
        if (prediction.isMissingNode() || prediction.isNull()) {
            return Optional.empty();
        }
        JsonNode model = prediction.path("model");
        return Optional.of(new PredictionPreview(
                analysis.path("id").asString(),
                analysis.path("symbol").asString(),
                Instant.parse(analysis.path("createdAt").asString()),
                LocalDate.parse(prediction.path("lastDay").asString()),
                prediction.path("lastClose").asDouble(),
                prediction.path("currency").asString(),
                prediction.path("horizonSessions").asInt(),
                prediction.path("direction").asString(),
                prediction.path("expectedChange").asDouble(),
                prediction.path("lowerChange").asDouble(),
                prediction.path("upperChange").asDouble(),
                prediction.path("intervalLevel").asDouble(),
                model.path("version").asInt(),
                model.path("chosenLabel").asString()));
    }

    static AgentPreview agentOf(JsonNode run) {
        List<JsonNode> lines = elements(run.path("comparison"));
        return new AgentPreview(
                run.path("id").asString(),
                run.path("symbol").asString(),
                run.path("algorithm").asString(),
                Instant.parse(run.path("computedAt").asString()),
                returnOf(lines, AGENT_LINE),
                returnOf(lines, BUY_AND_HOLD_LINE),
                run.path("isSynthetic").asBoolean());
    }

    private static Optional<Double> returnOf(List<JsonNode> lines, String code) {
        return lines.stream()
                .filter(line -> code.equals(line.path("code").asString()))
                .findFirst()
                .flatMap(line -> number(line, "totalReturn"));
    }

    @Override
    public List<AnomalyFacts> anomaliesOf(UserToken token, String symbol) {
        return get(aiService, aiServiceBreaker, token, MARKET_SIGNALS_PATH, symbol)
                .map(signals -> elements(signals.path("anomalies")).stream()
                        .map(anomaly -> new AnomalyFacts(
                                LocalDate.parse(anomaly.path("day").asString()),
                                number(anomaly, "zScore"),
                                text(anomaly, "sentence")))
                        .sorted(Comparator.comparing(AnomalyFacts::day).reversed())
                        .toList())
                .orElse(List.of());
    }

    @Override
    public Optional<NewsFacts> latestNewsOf(UserToken token, String symbol) {
        return get(aiService, aiServiceBreaker, token, INSTRUMENT_SENTIMENT_PATH, symbol)
                .flatMap(sentiment -> latest(sentiment.path("latest"), "publishedAt"))
                .map(article -> new NewsFacts(
                        article.path("title").asString(),
                        article.path("publisher").asString(),
                        Instant.parse(article.path("publishedAt").asString()),
                        article.path("label").asString(),
                        text(article, "link")));
    }

    // --- risk-lab -----------------------------------------------------------------------------

    @Override
    public Optional<StressPreview> latestOwnStressTest(UserToken token) {
        return get(riskLab, riskLabBreaker, token, STRESS_TESTS_PATH)
                .flatMap(runs -> latest(runs, "computedAt"))
                .flatMap(run -> text(run, "id"))
                .flatMap(id -> get(riskLab, riskLabBreaker, token, STRESS_TEST_PATH, id))
                .map(run -> stressOf(run, run.path("scenarioName").asString(), false));
    }

    @Override
    public Optional<StressPreview> latestPublishedStressTest(UserToken token) {
        return get(riskLab, riskLabBreaker, token, PUBLISHED_STRESS_TESTS_PATH)
                .flatMap(runs -> latest(runs, "publishedAt"))
                .flatMap(run -> text(run, "runId"))
                .flatMap(id -> get(riskLab, riskLabBreaker, token, PUBLISHED_STRESS_TEST_PATH, id))
                .map(published ->
                        stressOf(published.path("run"), published.path("title").asString(), true));
    }

    static StressPreview stressOf(JsonNode run, String title, boolean isPublished) {
        return new StressPreview(
                run.path("id").asString(),
                title,
                run.path("scenarioName").asString(),
                Instant.parse(run.path("computedAt").asString()),
                isPublished,
                BCT_MINIMUM_SOLVENCY,
                elements(run.path("banks")).stream()
                        .flatMap(bank -> solvencyOf(bank).stream())
                        .toList());
    }

    private static Optional<BankSolvency> solvencyOf(JsonNode bank) {
        return elements(bank.path("indicators")).stream()
                .filter(indicator ->
                        SOLVENCY_RATIO.equals(indicator.path("code").asString()))
                .findFirst()
                .map(indicator -> {
                    double start = indicator.path("start").asDouble();
                    double worst = elements(indicator.path("values")).stream()
                            .mapToDouble(JsonNode::asDouble)
                            .min()
                            .orElse(start);
                    return new BankSolvency(
                            bank.path("bankCode").asString(),
                            bank.path("bankName").asString(),
                            start,
                            worst);
                });
    }

    // --- Lecture champ par champ ----------------------------------------------------------------

    private static Optional<JsonNode> present(JsonNode node) {
        return node.isMissingNode() || node.isNull() ? Optional.empty() : Optional.of(node);
    }

    private static Optional<String> text(JsonNode node, String field) {
        return present(node.path(field)).map(JsonNode::asString);
    }

    private static Optional<Double> number(JsonNode node, String field) {
        return present(node.path(field)).filter(JsonNode::isNumber).map(JsonNode::asDouble);
    }

    private static Optional<Instant> instant(JsonNode node, String field) {
        return text(node, field).map(Instant::parse);
    }

    private static List<JsonNode> elements(JsonNode array) {
        List<JsonNode> elements = new ArrayList<>();
        if (array.isArray()) {
            array.forEach(elements::add);
        }
        return elements;
    }

    private static List<String> strings(JsonNode array) {
        return elements(array).stream().map(JsonNode::asString).toList();
    }

    /** L'élément le plus récent d'une liste, selon un horodatage ISO 8601. */
    private static Optional<JsonNode> latest(JsonNode array, String timestampField) {
        return elements(array).stream()
                .filter(element -> text(element, timestampField).isPresent())
                .max(Comparator.comparing(
                        element -> Instant.parse(element.path(timestampField).asString())));
    }
}

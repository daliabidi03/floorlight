package tn.esprit.floorlight.trading.infrastructure;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import tn.esprit.floorlight.trading.domain.LiveLedger;
import tn.esprit.floorlight.trading.domain.LiveStrategyEngine;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Les appels des stratégies en direct à market-engine ({@code /internal/v1/live-strategies}). */
@Component
class MarketEngineLiveStrategies implements LiveStrategyEngine {

    private static final String ROOT = "/internal/v1/live-strategies";

    private final RestClient client;
    private final JsonMapper jsonMapper;

    MarketEngineLiveStrategies(@Qualifier("marketEngineRestClient") RestClient client, JsonMapper jsonMapper) {
        this.client = client;
        this.jsonMapper = jsonMapper;
    }

    private record BacktestedRequest(UUID ownerId, UUID backtestId, String strategyKey) {}

    private record BacktestedPayload(String name, String symbol, String currency, JsonNode rules) {}

    private record DecisionRequest(
            String symbol,
            JsonNode rules,
            BigDecimal quantity,
            BigDecimal entryPrice,
            boolean hasEntered,
            BigDecimal cash) {}

    private record ReplayRequest(String symbol, JsonNode rules, LocalDate firstDay, BigDecimal capital) {}

    private record ReplayPayload(
            boolean hasSession,
            LocalDate lastDay,
            BigDecimal lastClose,
            BigDecimal finalValue,
            Double totalReturn,
            Integer tradeCount) {}

    @Override
    public Optional<BacktestedStrategy> backtested(UUID ownerId, UUID backtestId, String strategyKey) {
        try {
            BacktestedPayload payload = call(() -> client.post()
                    .uri(ROOT + "/backtested")
                    .body(new BacktestedRequest(ownerId, backtestId, strategyKey))
                    .retrieve()
                    .body(BacktestedPayload.class));
            return Optional.of(new BacktestedStrategy(
                    payload.name(),
                    payload.symbol(),
                    payload.currency(),
                    jsonMapper.writeValueAsString(payload.rules())));
        } catch (HttpClientErrorException.NotFound missing) {
            return Optional.empty();
        }
    }

    @Override
    public LiveAnswer decide(String symbol, String rules, LiveLedger ledger) {
        DecisionRequest request = new DecisionRequest(
                symbol,
                jsonMapper.readTree(rules),
                ledger.quantity(),
                ledger.entryPrice().orElse(null),
                ledger.hasEntered(),
                ledger.cash());
        return call(() ->
                client.post().uri(ROOT + "/decisions").body(request).retrieve().body(LiveAnswer.class));
    }

    @Override
    public Optional<SamePeriodBacktest> replay(String symbol, String rules, LocalDate firstDay, BigDecimal capital) {
        ReplayRequest request = new ReplayRequest(symbol, jsonMapper.readTree(rules), firstDay, capital);
        ReplayPayload payload = call(() ->
                client.post().uri(ROOT + "/replays").body(request).retrieve().body(ReplayPayload.class));
        if (!payload.hasSession()) {
            return Optional.empty();
        }
        return Optional.of(new SamePeriodBacktest(
                payload.lastDay(),
                payload.lastClose(),
                payload.finalValue(),
                payload.totalReturn(),
                payload.tradeCount()));
    }

    private static <T> T call(Supplier<T> request) {
        try {
            return request.get();
        } catch (HttpClientErrorException.NotFound missing) {
            throw missing;
        } catch (RestClientException failure) {
            throw new LiveEngineUnavailable("market-engine ne répond pas", failure);
        }
    }
}

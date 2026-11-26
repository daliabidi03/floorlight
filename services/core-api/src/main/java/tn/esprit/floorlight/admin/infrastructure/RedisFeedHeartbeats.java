package tn.esprit.floorlight.admin.infrastructure;

import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.admin.domain.FeedHeartbeats;
import tn.esprit.floorlight.admin.domain.FeedHeartbeatsSource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * L'état publié dans Redis par les processus de market-engine (ADM-12) : {@code market:status} par
 * le fil des prix (toutes les 5 s, `app/services/quote_channels.py`), {@code news:status} par la
 * collecte des actualités (`app/workers/news_status.py`).
 */
@Component
class RedisFeedHeartbeats implements FeedHeartbeatsSource {

    static final String PRICE_FEED_KEY = "market:status";
    static final String NEWS_FEED_KEY = "news:status";
    static final String HISTORY_KEY = "history:status";

    private static final Logger LOGGER = LoggerFactory.getLogger(RedisFeedHeartbeats.class);

    private final StringRedisTemplate redis;
    private final JsonMapper jsonMapper;

    RedisFeedHeartbeats(StringRedisTemplate redis, JsonMapper jsonMapper) {
        this.redis = redis;
        this.jsonMapper = jsonMapper;
    }

    @Override
    public FeedHeartbeats read() {
        try {
            return new FeedHeartbeats(
                    priceFeed(redis.opsForValue().get(PRICE_FEED_KEY)),
                    newsFeed(redis.opsForValue().get(NEWS_FEED_KEY)),
                    history(redis.opsForValue().get(HISTORY_KEY)));
        } catch (DataAccessException unreachable) {
            // Redis injoignable : aucune source ne peut être jugée vivante, la supervision le dit
            LOGGER.atWarn()
                    .addKeyValue("error", unreachable.getClass().getSimpleName())
                    .log("Redis ne répond pas : état des sources de données inconnu");
            return new FeedHeartbeats(null, null);
        }
    }

    private FeedHeartbeats.PriceFeed priceFeed(String message) {
        if (message == null) {
            return null;
        }
        JsonNode status = jsonMapper.readTree(message);
        List<FeedHeartbeats.Provider> providers = new ArrayList<>();
        for (JsonNode provider : status.path("realDelayed").path("providers")) {
            providers.add(new FeedHeartbeats.Provider(
                    provider.path("provider").asString(),
                    provider.path("name").asString(),
                    instant(provider.path("lastSuccessAt")),
                    text(provider.path("fallbackReason")),
                    provider.path("instruments").asInt(0),
                    provider.path("realPrices").asInt(0),
                    symbols(provider.path("notFound"))));
        }
        return new FeedHeartbeats.PriceFeed(
                status.path("mode").asString(), instant(status.path("heartbeatAt")), providers);
    }

    private FeedHeartbeats.NewsFeed newsFeed(String message) {
        if (message == null) {
            return null;
        }
        JsonNode status = jsonMapper.readTree(message);
        List<String> failed = new ArrayList<>();
        status.path("feedsFailed").forEach(code -> failed.add(code.asString()));
        return new FeedHeartbeats.NewsFeed(
                instant(status.path("heartbeatAt")),
                instant(status.path("lastRunAt")),
                status.path("feedsRead").asInt(),
                failed);
    }

    private FeedHeartbeats.History history(String message) {
        if (message == null) {
            return null;
        }
        JsonNode status = jsonMapper.readTree(message);
        String oldest = text(status.path("oldestLastDay"));
        return new FeedHeartbeats.History(
                instant(status.path("checkedAt")),
                LocalDate.parse(status.path("referenceDay").asString()),
                status.path("instruments").asInt(),
                status.path("late").asInt(),
                oldest == null ? null : LocalDate.parse(oldest));
    }

    /** Horodatage ISO 8601 de market-engine (« Z » ou « +00:00 »), nul s'il manque. */
    private static Instant instant(JsonNode value) {
        String text = text(value);
        return text == null ? null : OffsetDateTime.parse(text).toInstant();
    }

    /** Liste de symboles publiée ; vide pour un fil plus ancien qui ne la publie pas. */
    private static List<String> symbols(JsonNode values) {
        List<String> symbols = new ArrayList<>();
        values.forEach(symbol -> symbols.add(symbol.asString()));
        return symbols;
    }

    private static String text(JsonNode value) {
        return value.isMissingNode() || value.isNull() ? null : value.asString();
    }
}

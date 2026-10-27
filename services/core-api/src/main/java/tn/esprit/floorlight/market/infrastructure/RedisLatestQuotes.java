package tn.esprit.floorlight.market.infrastructure;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.Cursor;
import org.springframework.data.redis.core.ScanOptions;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.market.domain.LatestQuotes;
import tn.esprit.floorlight.market.domain.Quote;
import tools.jackson.databind.json.JsonMapper;

/** Relit les clés {@code quote:latest:*} (SCAN, jamais KEYS, qui bloquerait Redis). */
@Component
class RedisLatestQuotes implements LatestQuotes {

    private static final Logger LOGGER = LoggerFactory.getLogger(RedisLatestQuotes.class);
    private static final long SCAN_BATCH = 100;

    private final StringRedisTemplate redis;
    private final QuoteMessageParser parser;

    RedisLatestQuotes(StringRedisTemplate redis, JsonMapper jsonMapper) {
        this.redis = redis;
        this.parser = new QuoteMessageParser(jsonMapper);
    }

    @Override
    public List<Quote> readAll() {
        try {
            List<String> keys = new ArrayList<>();
            ScanOptions options = ScanOptions.scanOptions()
                    .match(RedisMarketChannels.LATEST_QUOTES_PATTERN)
                    .count(SCAN_BATCH)
                    .build();
            try (Cursor<String> cursor = redis.scan(options)) {
                cursor.forEachRemaining(keys::add);
            }
            if (keys.isEmpty()) {
                return List.of();
            }
            List<String> messages = redis.opsForValue().multiGet(keys);
            return messages == null
                    ? List.of()
                    : messages.stream()
                            .filter(Objects::nonNull)
                            .map(parser::parseQuote)
                            .toList();
        } catch (DataAccessException | IllegalArgumentException error) {
            // Redis absent au démarrage : le cache se remplira avec les prochaines cotations.
            LOGGER.atWarn().setCause(error).log("Dernières cotations illisibles");
            return List.of();
        }
    }
}

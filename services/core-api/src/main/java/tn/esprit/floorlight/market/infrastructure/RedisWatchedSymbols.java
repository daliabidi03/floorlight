package tn.esprit.floorlight.market.infrastructure;

import java.time.Instant;
import java.util.Set;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ZSetOperations.TypedTuple;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.market.domain.WatchedSymbolsStore;

/**
 * Ensemble trié {@code market:watched-symbols} : membre = symbole, score = heure d'expiration en
 * secondes depuis 1970 (lu par market-engine, {@code quote_channels.WATCHED_SYMBOLS_KEY}).
 */
@Component
class RedisWatchedSymbols implements WatchedSymbolsStore {

    static final String KEY = "market:watched-symbols";
    private static final Logger LOGGER = LoggerFactory.getLogger(RedisWatchedSymbols.class);

    private final StringRedisTemplate redis;

    RedisWatchedSymbols(StringRedisTemplate redis) {
        this.redis = redis;
    }

    @Override
    public void publish(Set<String> symbols, Instant expiresAt, Instant now) {
        try {
            if (!symbols.isEmpty()) {
                double score = expiresAt.getEpochSecond();
                Set<TypedTuple<String>> members = symbols.stream()
                        .map(symbol -> TypedTuple.of(symbol, score))
                        .collect(Collectors.toSet());
                redis.opsForZSet().add(KEY, members);
            }
            redis.opsForZSet().removeRangeByScore(KEY, Double.NEGATIVE_INFINITY, now.getEpochSecond());
        } catch (DataAccessException error) {
            // Redis absent : market-engine garde le rafraîchissement ordinaire, sans priorité.
            LOGGER.atWarn().setCause(error).log("Instruments regardés non publiés");
        }
    }
}

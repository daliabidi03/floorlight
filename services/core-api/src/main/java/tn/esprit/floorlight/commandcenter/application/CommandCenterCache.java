package tn.esprit.floorlight.commandcenter.application;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.commandcenter.domain.CommandCenter;

/**
 * Un cache court par utilisateur et par portefeuille affiché (EXT-243, B.7) : un retour au tableau
 * de bord dans les 15 secondes ne relit rien. Les cours, eux, arrivent en direct par WebSocket.
 */
@Component
class CommandCenterCache {

    static final Duration LIFETIME = Duration.ofSeconds(15);
    /** Au-delà, les entrées expirées sont retirées à la prochaine écriture. */
    static final int PURGE_ABOVE = 500;

    private record Key(UUID userId, Optional<UUID> portfolioId) {}

    private record Entry(Instant expiresAt, CommandCenter value) {}

    private final Map<Key, Entry> entries = new ConcurrentHashMap<>();
    private final Clock clock;

    CommandCenterCache(Clock clock) {
        this.clock = clock;
    }

    CommandCenter getOrCompute(UUID userId, Optional<UUID> portfolioId, Supplier<CommandCenter> compute) {
        Key key = new Key(userId, portfolioId);
        Instant now = clock.instant();
        Entry cached = entries.get(key);
        if (cached != null && now.isBefore(cached.expiresAt())) {
            return cached.value();
        }
        CommandCenter value = compute.get();
        if (entries.size() > PURGE_ABOVE) {
            entries.values().removeIf(entry -> !now.isBefore(entry.expiresAt()));
        }
        entries.put(key, new Entry(now.plus(LIFETIME), value));
        return value;
    }
}

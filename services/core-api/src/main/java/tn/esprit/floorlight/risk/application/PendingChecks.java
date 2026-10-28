package tn.esprit.floorlight.risk.application;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * Portefeuilles dont un contrôle de limites attend son tour : après une exécution (sa mesure) ou un
 * changement de limites (ADR-012 D17). La veille du marché les laisse à ce contrôle, qui ouvrira
 * l'alerte avec sa vraie cause. Marqué avant la validation de la transaction, pour que la veille ne
 * puisse pas passer entre les deux.
 */
@Component
class PendingChecks {

    private final Map<UUID, Integer> pending = new ConcurrentHashMap<>();

    void add(UUID portfolioId) {
        pending.merge(portfolioId, 1, Integer::sum);
    }

    void remove(UUID portfolioId) {
        pending.computeIfPresent(portfolioId, (ignored, count) -> count > 1 ? count - 1 : null);
    }

    boolean isPending(UUID portfolioId) {
        return pending.containsKey(portfolioId);
    }
}

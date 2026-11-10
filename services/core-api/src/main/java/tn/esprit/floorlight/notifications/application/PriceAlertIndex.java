package tn.esprit.floorlight.notifications.application;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.notifications.domain.PriceAlert;

/**
 * Les alertes qui attendent, par symbole, en mémoire (ADR-052 D4) : chaque cotation est comparée sans
 * lecture en base. La base fait foi : une alerte déjà déclenchée ou retirée ne repart jamais.
 */
@Component
class PriceAlertIndex {

    private final Map<String, List<PriceAlert>> bySymbol = new ConcurrentHashMap<>();

    void replaceAll(List<PriceAlert> active) {
        bySymbol.clear();
        active.forEach(this::add);
    }

    void add(PriceAlert alert) {
        bySymbol.computeIfAbsent(alert.symbol(), symbol -> new CopyOnWriteArrayList<>())
                .add(alert);
    }

    void remove(UUID alertId) {
        bySymbol.values().forEach(alerts -> alerts.removeIf(alert -> alert.id().equals(alertId)));
    }

    void removeAllOf(UUID userId) {
        bySymbol.values()
                .forEach(alerts -> alerts.removeIf(alert -> alert.userId().equals(userId)));
    }

    /** Les alertes de ce symbole que ce cours déclenche ; elles quittent l'index aussitôt. */
    List<PriceAlert> takeReached(String symbol, BigDecimal price) {
        List<PriceAlert> alerts = bySymbol.get(symbol);
        if (alerts == null || alerts.isEmpty()) {
            return List.of();
        }
        List<PriceAlert> reached =
                alerts.stream().filter(alert -> alert.isReachedBy(price)).toList();
        alerts.removeAll(reached);
        return reached;
    }
}

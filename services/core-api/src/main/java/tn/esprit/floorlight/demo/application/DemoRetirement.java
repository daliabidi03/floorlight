package tn.esprit.floorlight.demo.application;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import tn.esprit.floorlight.demo.domain.DemoPlatform;
import tn.esprit.floorlight.demo.domain.PendingDemoOrder;
import tn.esprit.floorlight.identity.DemoClients;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;

/**
 * Retrait des clients de démonstration actifs (ADR-017), avant un nouveau rejeu ou par {@code task
 * seed:demo:reset}. Chaque client annule ses ordres en attente et lève ses protections par l'API,
 * comme il le ferait lui-même ; puis son compte est désactivé. Rien n'est effacé : exécutions,
 * mouvements de liquidités, mesures de risque et journal d'audit sont en ajout seul (SEC-04), et
 * leurs lignes restent étiquetées « Démonstration ».
 */
public final class DemoRetirement {

    private final DemoClients clients;
    private final DemoPlatform platform;
    private final ApplicationEventPublisher events;

    public DemoRetirement(DemoClients clients, DemoPlatform platform, ApplicationEventPublisher events) {
        this.clients = clients;
        this.platform = platform;
        this.events = events;
    }

    /** Renvoie le nombre de clients retirés. */
    public int retireAll() {
        List<UUID> active = clients.active();
        for (UUID clientId : active) {
            for (UUID portfolioId : platform.portfolios(clientId)) {
                for (PendingDemoOrder order : platform.pendingOrders(clientId, portfolioId)) {
                    platform.cancel(clientId, order.id());
                }
                for (UUID protectionId : platform.liveProtections(clientId, portfolioId)) {
                    platform.removeProtection(clientId, protectionId);
                }
            }
            clients.retire(clientId);
        }
        events.publishEvent(new AuditableAction(
                null,
                Set.of(),
                AuditAction.DEMO_CLIENTS_REMOVED,
                "DEMO",
                "clients",
                Map.of("clients", String.valueOf(active.size()))));
        return active.size();
    }
}

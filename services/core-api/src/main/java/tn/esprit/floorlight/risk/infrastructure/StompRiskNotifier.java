package tn.esprit.floorlight.risk.infrastructure;

import java.util.UUID;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.risk.domain.RiskNotifier;

/** {@code /user/queue/risk} : l'interface relit ce qui concerne le portefeuille (RSK-04). */
@Component
class StompRiskNotifier implements RiskNotifier {

    static final String DESTINATION = "/queue/risk";

    private final SimpMessagingTemplate messaging;

    StompRiskNotifier(SimpMessagingTemplate messaging) {
        this.messaging = messaging;
    }

    /** Message envoyé : de quoi savoir quoi relire, sans montant. REVIEW : mesure prête ; ALERT : alertes. */
    record RiskMessage(String kind, UUID portfolioId, int newAlerts) {}

    @Override
    public void reviewReady(UUID ownerId, UUID portfolioId) {
        messaging.convertAndSendToUser(ownerId.toString(), DESTINATION, new RiskMessage("REVIEW", portfolioId, 0));
    }

    @Override
    public void alertsChanged(UUID ownerId, UUID portfolioId, int newAlerts) {
        messaging.convertAndSendToUser(
                ownerId.toString(), DESTINATION, new RiskMessage("ALERT", portfolioId, newAlerts));
    }
}

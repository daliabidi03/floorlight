package tn.esprit.floorlight.notifications.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.LatestPrices;
import tn.esprit.floorlight.notifications.domain.PriceAlert;
import tn.esprit.floorlight.notifications.domain.PriceAlertDirection;
import tn.esprit.floorlight.notifications.domain.PriceAlerts;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/** Créer, lire et retirer ses alertes de prix (EXT-53, ADR-052 D4). */
@Service
public class PriceAlertService {

    private static final String ALERT_TARGET = "PRICE_ALERT";

    private final PriceAlerts alerts;
    private final PriceAlertIndex index;
    private final InstrumentCatalogue catalogue;
    private final LatestPrices latestPrices;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    PriceAlertService(
            PriceAlerts alerts,
            PriceAlertIndex index,
            InstrumentCatalogue catalogue,
            LatestPrices latestPrices,
            ApplicationEventPublisher events,
            Clock clock) {
        this.alerts = alerts;
        this.index = index;
        this.catalogue = catalogue;
        this.latestPrices = latestPrices;
        this.events = events;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<PriceAlert> of(UUID userId) {
        return alerts.of(userId);
    }

    @Transactional
    public PriceAlert create(
            NotificationActor actor, String symbol, PriceAlertDirection direction, BigDecimal threshold) {
        if (catalogue.find(symbol).isEmpty()) {
            throw new BusinessException(Kind.NOT_FOUND, "INSTRUMENT_NOT_FOUND", "Instrument inconnu : " + symbol + ".");
        }
        if (threshold.signum() <= 0) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST, "PRICE_ALERT_THRESHOLD_INVALID", "Le seuil doit être un prix positif.");
        }
        latestPrices.latest(symbol).ifPresent(latest -> {
            if (direction.isReachedBy(latest.price(), threshold)) {
                throw new BusinessException(
                        Kind.RULE_VIOLATION,
                        "PRICE_ALERT_ALREADY_REACHED",
                        direction == PriceAlertDirection.ABOVE
                                ? "Le cours est déjà au-dessus de ce seuil : choisissez un seuil plus haut."
                                : "Le cours est déjà au-dessous de ce seuil : choisissez un seuil plus bas.");
            }
        });
        if (alerts.countActive(actor.id()) >= PriceAlert.MAX_ACTIVE_PER_USER) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "PRICE_ALERT_LIMIT",
                    "Vous avez déjà " + PriceAlert.MAX_ACTIVE_PER_USER + " alertes qui attendent : retirez-en une.");
        }
        PriceAlert alert = new PriceAlert(
                UUID.randomUUID(), actor.id(), symbol, direction, threshold, clock.instant(), null, null);
        alerts.insert(alert);
        index.add(alert);
        audit(actor, AuditAction.PRICE_ALERT_CREATED, alert);
        return alert;
    }

    @Transactional
    public void delete(NotificationActor actor, UUID alertId) {
        PriceAlert alert = alerts.of(actor.id()).stream()
                .filter(candidate -> candidate.id().equals(alertId))
                .findFirst()
                .orElseThrow(() ->
                        new BusinessException(Kind.NOT_FOUND, "PRICE_ALERT_NOT_FOUND", "Alerte de prix introuvable."));
        alerts.delete(actor.id(), alertId);
        index.remove(alertId);
        audit(actor, AuditAction.PRICE_ALERT_DELETED, alert);
    }

    private void audit(NotificationActor actor, AuditAction action, PriceAlert alert) {
        events.publishEvent(new AuditableAction(
                actor.id(),
                actor.roles(),
                action,
                ALERT_TARGET,
                alert.id().toString(),
                Map.of(
                        "symbol", alert.symbol(),
                        "direction", alert.direction().name(),
                        "threshold", alert.threshold().toPlainString())));
    }
}

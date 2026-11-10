package tn.esprit.floorlight.notifications.application;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.market.PriceChanged;
import tn.esprit.floorlight.notifications.domain.PriceAlerts;

/** Chaque cotation reçue, comparée aux alertes qui attendent sur son symbole (ADR-052 D4). */
@Component
class PriceAlertWatch {

    private final PriceAlerts alerts;
    private final PriceAlertIndex index;
    private final PriceAlertTrigger trigger;

    PriceAlertWatch(PriceAlerts alerts, PriceAlertIndex index, PriceAlertTrigger trigger) {
        this.alerts = alerts;
        this.index = index;
        this.trigger = trigger;
    }

    @EventListener(ApplicationReadyEvent.class)
    void load() {
        index.replaceAll(alerts.allActive());
    }

    /** Sur le fil de réception : une comparaison en mémoire ; l'écriture part sur un autre fil. */
    @EventListener
    void onPrice(PriceChanged changed) {
        index.takeReached(changed.symbol(), changed.price()).forEach(alert -> trigger.trigger(alert, changed.price()));
    }
}

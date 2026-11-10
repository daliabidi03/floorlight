package tn.esprit.floorlight.notifications.application;

import java.math.BigDecimal;
import java.time.Clock;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.notifications.domain.NotificationTexts;
import tn.esprit.floorlight.notifications.domain.PriceAlert;
import tn.esprit.floorlight.notifications.domain.PriceAlertDirection;
import tn.esprit.floorlight.notifications.domain.PriceAlerts;

/**
 * Le déclenchement d'une alerte, hors du fil de réception des cotations : écrit une seule fois en base,
 * puis notifié (EXT-53).
 */
@Component
class PriceAlertTrigger {

    private final PriceAlerts alerts;
    private final NotificationCenter center;
    private final InstrumentCatalogue catalogue;
    private final Clock clock;

    PriceAlertTrigger(PriceAlerts alerts, NotificationCenter center, InstrumentCatalogue catalogue, Clock clock) {
        this.alerts = alerts;
        this.center = center;
        this.catalogue = catalogue;
        this.clock = clock;
    }

    @Async
    @Transactional
    public void trigger(PriceAlert alert, BigDecimal price) {
        if (!alerts.markTriggered(alert.id(), price, clock.instant())) {
            return;
        }
        String currency =
                catalogue.find(alert.symbol()).map(InstrumentTerms::currency).orElse(null);
        center.deliver(NotificationTexts.priceAlert(
                alert.userId(),
                alert.symbol(),
                alert.direction() == PriceAlertDirection.ABOVE,
                alert.threshold(),
                price,
                currency));
    }
}

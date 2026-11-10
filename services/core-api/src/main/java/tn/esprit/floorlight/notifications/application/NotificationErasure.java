package tn.esprit.floorlight.notifications.application;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.identity.AccountErased;
import tn.esprit.floorlight.notifications.domain.NotificationPreferences;
import tn.esprit.floorlight.notifications.domain.Notifications;
import tn.esprit.floorlight.notifications.domain.PriceAlerts;

/** Un compte effacé (SEC-05) perd ses notifications, ses préférences et ses alertes, dans la même transaction. */
@Component
class NotificationErasure {

    private final Notifications notifications;
    private final NotificationPreferences preferences;
    private final PriceAlerts alerts;
    private final PriceAlertIndex index;

    NotificationErasure(
            Notifications notifications,
            NotificationPreferences preferences,
            PriceAlerts alerts,
            PriceAlertIndex index) {
        this.notifications = notifications;
        this.preferences = preferences;
        this.alerts = alerts;
        this.index = index;
    }

    @EventListener
    void onErased(AccountErased erased) {
        notifications.deleteAllOf(erased.userId());
        preferences.deleteAllOf(erased.userId());
        alerts.deleteAllOf(erased.userId());
        index.removeAllOf(erased.userId());
    }
}

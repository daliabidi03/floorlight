package tn.esprit.floorlight.notifications.application;

import java.time.Clock;
import java.util.EnumMap;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.notifications.domain.DeliveryChannel;
import tn.esprit.floorlight.notifications.domain.NotificationPreferences;
import tn.esprit.floorlight.notifications.domain.NotificationType;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/** Le choix de chaque type : dans l'application, par e-mail, ou désactivé (EXT-54, ADR-052 D3). */
@Service
public class NotificationPreferencesService {

    private final NotificationPreferences preferences;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    NotificationPreferencesService(NotificationPreferences preferences, ApplicationEventPublisher events, Clock clock) {
        this.preferences = preferences;
        this.events = events;
        this.clock = clock;
    }

    /** Chaque type, dans l'ordre de l'énumération ; un type jamais réglé vaut « dans l'application ». */
    @Transactional(readOnly = true)
    public Map<NotificationType, DeliveryChannel> of(UUID userId) {
        Map<NotificationType, DeliveryChannel> chosen = preferences.channelsOf(userId);
        Map<NotificationType, DeliveryChannel> all = new EnumMap<>(NotificationType.class);
        for (NotificationType type : NotificationType.values()) {
            all.put(type, chosen.getOrDefault(type, DeliveryChannel.DEFAULT));
        }
        return all;
    }

    @Transactional
    public Map<NotificationType, DeliveryChannel> update(
            NotificationActor actor, Map<NotificationType, DeliveryChannel> changes) {
        if (changes.get(NotificationType.SECURITY) == DeliveryChannel.EMAIL) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST,
                    "SECURITY_EMAIL_ALWAYS_SENT",
                    "Les alertes de sécurité partent toujours par e-mail : choisissez « Dans l'application » ou"
                            + " « Désactivé » pour la cloche.");
        }
        Map<NotificationType, DeliveryChannel> current = of(actor.id());
        Map<String, String> changed = new TreeMap<>();
        changes.forEach((type, channel) -> {
            if (current.get(type) != channel) {
                changed.put(type.name(), channel.name());
            }
        });
        Map<NotificationType, DeliveryChannel> next = new EnumMap<>(current);
        next.putAll(changes);
        preferences.save(actor.id(), next, clock.instant());
        if (!changed.isEmpty()) {
            events.publishEvent(AuditableAction.onOwnAccount(
                    actor.id(), actor.roles(), AuditAction.NOTIFICATION_PREFERENCES_CHANGED, changed));
        }
        return next;
    }
}

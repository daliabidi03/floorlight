package tn.esprit.floorlight.notifications.application;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.notifications.domain.DeliveryChannel;
import tn.esprit.floorlight.notifications.domain.Notification;
import tn.esprit.floorlight.notifications.domain.NotificationDraft;
import tn.esprit.floorlight.notifications.domain.NotificationPreferences;
import tn.esprit.floorlight.notifications.domain.NotificationType;
import tn.esprit.floorlight.notifications.domain.Notifications;

/**
 * Remet une notification selon le choix de son destinataire (EXT-54, ADR-052 D3) : rien si le type est
 * désactivé ; sinon écrite en base, puis poussée (et envoyée par e-mail) après la validation.
 */
@Service
class NotificationCenter {

    private final Notifications notifications;
    private final NotificationPreferences preferences;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    NotificationCenter(
            Notifications notifications,
            NotificationPreferences preferences,
            ApplicationEventPublisher events,
            Clock clock) {
        this.notifications = notifications;
        this.preferences = preferences;
        this.events = events;
        this.clock = clock;
    }

    @Transactional
    Optional<Notification> deliver(NotificationDraft draft) {
        DeliveryChannel channel = channelFor(draft.userId(), draft.type());
        if (!channel.isStored()) {
            return Optional.empty();
        }
        Notification notification = new Notification(
                UUID.randomUUID(),
                draft.userId(),
                draft.type(),
                draft.title(),
                draft.body(),
                draft.link(),
                draft.summary(),
                draft.groupKey(),
                draft.subjectName(),
                clock.instant(),
                null);
        notifications.insert(notification);
        events.publishEvent(new NotificationStored(notification, channel.isMailed()));
        return Optional.of(notification);
    }

    /**
     * Le même type pour beaucoup de comptes (une annonce) : les préférences lues en une fois, les
     * notifications écrites en une fois ; une seule poussée groupée après la validation.
     */
    @Transactional
    int deliverAll(NotificationType type, List<NotificationDraft> drafts) {
        Map<UUID, DeliveryChannel> chosen = preferences.channelsFor(
                type, drafts.stream().map(NotificationDraft::userId).toList());
        Instant now = clock.instant();
        List<Notification> stored = new ArrayList<>();
        Set<UUID> mailed = new HashSet<>();
        for (NotificationDraft draft : drafts) {
            DeliveryChannel channel = chosen.getOrDefault(draft.userId(), DeliveryChannel.DEFAULT);
            if (channel.isStored()) {
                stored.add(new Notification(
                        UUID.randomUUID(),
                        draft.userId(),
                        draft.type(),
                        draft.title(),
                        draft.body(),
                        draft.link(),
                        draft.summary(),
                        draft.groupKey(),
                        draft.subjectName(),
                        now,
                        null));
            }
            if (channel.isMailed()) {
                mailed.add(draft.userId());
            }
        }
        if (!stored.isEmpty()) {
            notifications.insertAll(stored);
            events.publishEvent(new NotificationsStored(stored, mailed));
        }
        return stored.size();
    }

    /** L'e-mail d'une alerte de sécurité part toujours (ADR-051 D6) : seule la copie dans la cloche se règle. */
    private DeliveryChannel channelFor(UUID userId, NotificationType type) {
        DeliveryChannel chosen = preferences.channelsOf(userId).getOrDefault(type, DeliveryChannel.DEFAULT);
        return type == NotificationType.SECURITY && chosen == DeliveryChannel.EMAIL ? DeliveryChannel.APP : chosen;
    }
}

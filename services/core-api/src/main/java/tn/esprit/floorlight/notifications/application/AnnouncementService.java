package tn.esprit.floorlight.notifications.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.AccountRoster;
import tn.esprit.floorlight.identity.AccountRoster.RosterAccount;
import tn.esprit.floorlight.notifications.domain.Announcement;
import tn.esprit.floorlight.notifications.domain.Announcements;
import tn.esprit.floorlight.notifications.domain.NotificationTexts;
import tn.esprit.floorlight.notifications.domain.NotificationType;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Les annonces de l'administration (EXT-55, ADR-052 D5) : à tous les comptes actifs ou à ceux d'un
 * rôle, chacun selon sa préférence « Annonce » ; chaque envoi est audité.
 */
@Service
public class AnnouncementService {

    static final Set<String> ROLES = Set.of("ADMIN", "INSTRUCTOR", "ANALYST", "TRADER");
    private static final String ACTIVE = "ACTIVE";
    private static final int HISTORY_SIZE = 50;
    private static final String ANNOUNCEMENT_TARGET = "ANNOUNCEMENT";

    private final Announcements announcements;
    private final AccountRoster roster;
    private final NotificationCenter center;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    AnnouncementService(
            Announcements announcements,
            AccountRoster roster,
            NotificationCenter center,
            ApplicationEventPublisher events,
            Clock clock) {
        this.announcements = announcements;
        this.roster = roster;
        this.center = center;
        this.events = events;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<Announcement> history() {
        return announcements.recent(HISTORY_SIZE);
    }

    @Transactional
    public Announcement send(NotificationActor admin, String audience, String title, String body) {
        String target = audience == null || audience.isBlank() ? Announcement.EVERYONE : audience;
        if (!Announcement.EVERYONE.equals(target) && !ROLES.contains(target)) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST, "ANNOUNCEMENT_AUDIENCE_UNKNOWN", "Public inconnu : " + target + ".");
        }
        String cleanTitle = text(title, Announcement.MAX_TITLE_LENGTH, "Le titre");
        String cleanBody = text(body, Announcement.MAX_BODY_LENGTH, "Le texte");
        List<UUID> recipients = roster.all().stream()
                .filter(account -> ACTIVE.equals(account.status()))
                .filter(account ->
                        Announcement.EVERYONE.equals(target) || account.roles().contains(target))
                .map(RosterAccount::id)
                .toList();
        Instant now = clock.instant();
        Announcement announcement =
                new Announcement(UUID.randomUUID(), admin.id(), target, cleanTitle, cleanBody, recipients.size(), now);
        announcements.insert(announcement);
        center.deliverAll(
                NotificationType.ANNOUNCEMENT,
                recipients.stream()
                        .map(userId -> NotificationTexts.announcement(userId, cleanTitle, cleanBody))
                        .toList());
        events.publishEvent(new AuditableAction(
                admin.id(),
                admin.roles(),
                AuditAction.ANNOUNCEMENT_SENT,
                ANNOUNCEMENT_TARGET,
                announcement.id().toString(),
                Map.of("audience", target, "recipients", String.valueOf(recipients.size()), "title", cleanTitle)));
        return announcement;
    }

    private static String text(String value, int maxLength, String name) {
        String trimmed = value == null ? "" : value.strip();
        if (trimmed.isEmpty() || trimmed.length() > maxLength) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST,
                    "ANNOUNCEMENT_TEXT_INVALID",
                    name + " est obligatoire et fait au plus " + maxLength + " caractères.");
        }
        return trimmed;
    }
}

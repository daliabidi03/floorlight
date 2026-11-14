package tn.esprit.floorlight.notifications.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.notifications.application.NotificationInbox.InboxPage;
import tn.esprit.floorlight.notifications.domain.Announcement;
import tn.esprit.floorlight.notifications.domain.DeliveryChannel;
import tn.esprit.floorlight.notifications.domain.Notification;
import tn.esprit.floorlight.notifications.domain.NotificationType;
import tn.esprit.floorlight.notifications.domain.PriceAlert;
import tn.esprit.floorlight.notifications.domain.PriceAlertDirection;

/** Les échanges des notifications, des préférences, des alertes de prix et des annonces (EXT-53 à EXT-55). */
public final class NotificationContracts {

    private NotificationContracts() {}

    @Schema(description = "Une notification ; « readAt » vide tant qu'elle n'est pas lue")
    public record NotificationResponse(
            UUID id,
            NotificationType type,
            String typeLabel,
            String title,
            String body,

            @Schema(
                    types = {"string", "null"},
                    description = "Adresse de Floorlight à ouvrir")
            String link,

            @Schema(description = "Ce qui s'est passé, en une ligne, avec l'objet et le chiffre clé (EXT-101)")
            String summary,

            @Schema(description = "Les notifications répétitives, de même clé et à la suite, sont regroupées")
            String groupKey,

            @Schema(
                    types = {"string", "null"},
                    description = "Qui : nul pour « Vous » ; l'auteur ou l'utilisateur concerné sinon")
            String subjectName,

            Instant createdAt,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant readAt) {

        static NotificationResponse of(Notification notification) {
            return new NotificationResponse(
                    notification.id(),
                    notification.type(),
                    notification.type().label(),
                    notification.title(),
                    notification.body(),
                    notification.link(),
                    notification.summary(),
                    notification.groupKey(),
                    notification.subjectName(),
                    notification.createdAt(),
                    notification.readAt());
        }
    }

    public record NotificationPageResponse(
            List<NotificationResponse> items, long total, long unreadCount, int page, int pageSize) {

        static NotificationPageResponse of(InboxPage page) {
            return new NotificationPageResponse(
                    page.items().stream().map(NotificationResponse::of).toList(),
                    page.total(),
                    page.unreadCount(),
                    page.page(),
                    page.pageSize());
        }
    }

    public record UnreadCountResponse(long unreadCount) {}

    public record MarkedResponse(int marked) {}

    @Schema(description = "Le choix d'un type : dans l'application, par e-mail (et dans l'application), ou désactivé")
    public record PreferenceResponse(
            NotificationType type,
            String label,
            DeliveryChannel channel,

            @Schema(
                    description =
                            "Les choix possibles pour ce type (la sécurité n'a pas « par e-mail » : l'e-mail part toujours)")
            List<DeliveryChannel> allowedChannels) {}

    public record PreferenceChange(
            @NotNull NotificationType type, @NotNull DeliveryChannel channel) {}

    public record PreferencesRequest(
            @NotNull @Size(max = 20) List<@Valid @NotNull PreferenceChange> preferences) {}

    public record PriceAlertRequest(
            @NotBlank @Size(max = 32) String symbol,
            @NotNull PriceAlertDirection direction,

            @NotNull @DecimalMin(value = "0", inclusive = false) @Digits(integer = 16, fraction = 8)
            BigDecimal threshold) {}

    @Schema(description = "Une alerte de prix ; « triggeredAt » vide tant qu'elle attend")
    public record PriceAlertResponse(
            UUID id,
            String symbol,
            PriceAlertDirection direction,
            BigDecimal threshold,
            Instant createdAt,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant triggeredAt,

            @Schema(types = {"number", "null"}) BigDecimal triggerPrice) {

        static PriceAlertResponse of(PriceAlert alert) {
            return new PriceAlertResponse(
                    alert.id(),
                    alert.symbol(),
                    alert.direction(),
                    alert.threshold(),
                    alert.createdAt(),
                    alert.triggeredAt(),
                    alert.triggerPrice());
        }
    }

    public record AnnouncementRequest(
            @NotBlank @Pattern(regexp = "ALL|ADMIN|INSTRUCTOR|ANALYST|TRADER")
            String audience,

            @NotBlank @Size(max = Announcement.MAX_TITLE_LENGTH)
            String title,

            @NotBlank @Size(max = Announcement.MAX_BODY_LENGTH)
            String body) {}

    @Schema(description = "Une annonce envoyée : son public (« ALL » ou un rôle) et son nombre de destinataires")
    public record AnnouncementResponse(
            UUID id, String audience, String title, String body, int recipients, Instant sentAt) {

        static AnnouncementResponse of(Announcement announcement) {
            return new AnnouncementResponse(
                    announcement.id(),
                    announcement.audience(),
                    announcement.title(),
                    announcement.body(),
                    announcement.recipients(),
                    announcement.sentAt());
        }
    }
}

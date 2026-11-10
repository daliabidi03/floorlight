package tn.esprit.floorlight.notifications.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.notifications.api.NotificationContracts.MarkedResponse;
import tn.esprit.floorlight.notifications.api.NotificationContracts.NotificationPageResponse;
import tn.esprit.floorlight.notifications.api.NotificationContracts.PreferenceChange;
import tn.esprit.floorlight.notifications.api.NotificationContracts.PreferenceResponse;
import tn.esprit.floorlight.notifications.api.NotificationContracts.PreferencesRequest;
import tn.esprit.floorlight.notifications.api.NotificationContracts.UnreadCountResponse;
import tn.esprit.floorlight.notifications.application.NotificationInbox;
import tn.esprit.floorlight.notifications.application.NotificationPreferencesService;
import tn.esprit.floorlight.notifications.domain.DeliveryChannel;
import tn.esprit.floorlight.notifications.domain.NotificationType;

/** Mes notifications et mes préférences (EXT-53, EXT-54) : chaque compte ne lit que les siennes. */
@RestController
@RequestMapping("/api/v1/me")
@Tag(name = "Notifications")
public class NotificationController {

    private static final int DEFAULT_PAGE_SIZE = 20;
    private static final List<DeliveryChannel> ALL_CHANNELS = List.of(DeliveryChannel.values());
    private static final List<DeliveryChannel> SECURITY_CHANNELS = List.of(DeliveryChannel.APP, DeliveryChannel.OFF);

    private final NotificationInbox inbox;
    private final NotificationPreferencesService preferences;

    public NotificationController(NotificationInbox inbox, NotificationPreferencesService preferences) {
        this.inbox = inbox;
        this.preferences = preferences;
    }

    @GetMapping("/notifications")
    @Operation(
            operationId = "listMyNotifications",
            summary = "Mes notifications, des plus récentes aux plus anciennes (filtre par type, non lues)")
    public NotificationPageResponse list(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) NotificationType type,
            @RequestParam(defaultValue = "false") boolean unreadOnly,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "" + DEFAULT_PAGE_SIZE) int pageSize) {
        return NotificationPageResponse.of(
                inbox.page(Actors.idOf(jwt), Optional.ofNullable(type), unreadOnly, page, pageSize));
    }

    @GetMapping("/notifications/unread-count")
    @Operation(operationId = "countMyUnreadNotifications", summary = "Le nombre de notifications non lues (la cloche)")
    public UnreadCountResponse unreadCount(@AuthenticationPrincipal Jwt jwt) {
        return new UnreadCountResponse(inbox.unreadCount(Actors.idOf(jwt)));
    }

    @PostMapping("/notifications/{notificationId}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(operationId = "markNotificationRead", summary = "Marquer une notification comme lue")
    public void markRead(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID notificationId) {
        inbox.markRead(Actors.idOf(jwt), notificationId);
    }

    @PostMapping("/notifications/read-all")
    @Operation(operationId = "markAllNotificationsRead", summary = "Tout marquer comme lu")
    public MarkedResponse markAllRead(@AuthenticationPrincipal Jwt jwt) {
        return new MarkedResponse(inbox.markAllRead(Actors.idOf(jwt)));
    }

    @GetMapping("/notification-preferences")
    @Operation(operationId = "getMyNotificationPreferences", summary = "Mon choix pour chaque type de notification")
    public List<PreferenceResponse> preferences(@AuthenticationPrincipal Jwt jwt) {
        return responseOf(preferences.of(Actors.idOf(jwt)));
    }

    @PutMapping("/notification-preferences")
    @Operation(
            operationId = "updateMyNotificationPreferences",
            summary = "Changer mon choix pour un ou plusieurs types (audité)")
    public List<PreferenceResponse> updatePreferences(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PreferencesRequest request) {
        Map<NotificationType, DeliveryChannel> changes = new EnumMap<>(NotificationType.class);
        for (PreferenceChange change : request.preferences()) {
            changes.put(change.type(), change.channel());
        }
        return responseOf(preferences.update(Actors.of(jwt), changes));
    }

    private static List<PreferenceResponse> responseOf(Map<NotificationType, DeliveryChannel> channels) {
        return channels.entrySet().stream()
                .map(entry -> new PreferenceResponse(
                        entry.getKey(),
                        entry.getKey().label(),
                        entry.getValue(),
                        entry.getKey() == NotificationType.SECURITY ? SECURITY_CHANNELS : ALL_CHANNELS))
                .toList();
    }
}

package tn.esprit.floorlight.notifications.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.notifications.api.NotificationContracts.PriceAlertResponse;
import tn.esprit.floorlight.notifications.application.NotificationInbox;
import tn.esprit.floorlight.notifications.application.PriceAlertService;

/**
 * Ce que la barre du haut montre de mes notifications, en une lecture (NFR-01, ADR-094) : la cloche
 * et mes alertes de prix. Chaque partie reste lisible seule, à son adresse habituelle.
 */
@RestController
@RequestMapping("/api/v1/me/notifications/summary")
@Tag(name = "Notifications")
public class NotificationSummaryController {

    private final NotificationInbox inbox;
    private final PriceAlertService alerts;

    NotificationSummaryController(NotificationInbox inbox, PriceAlertService alerts) {
        this.inbox = inbox;
        this.alerts = alerts;
    }

    @Schema(description = "La cloche et mes alertes de prix")
    record NotificationSummaryResponse(
            @Schema(description = "Notifications non lues", example = "3")
            long unreadCount,

            @Schema(description = "Mes alertes : celles qui attendent, puis les dernières déclenchées")
            List<PriceAlertResponse> priceAlerts) {}

    @GetMapping
    @Operation(
            operationId = "getMyNotificationSummary",
            summary = "La barre du haut : notifications non lues et alertes de prix en une lecture")
    public NotificationSummaryResponse getMyNotificationSummary(@AuthenticationPrincipal Jwt jwt) {
        UUID userId = Actors.idOf(jwt);
        return new NotificationSummaryResponse(
                inbox.unreadCount(userId),
                alerts.of(userId).stream().map(PriceAlertResponse::of).toList());
    }
}

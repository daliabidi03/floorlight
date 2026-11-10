package tn.esprit.floorlight.notifications.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.notifications.api.NotificationContracts.AnnouncementRequest;
import tn.esprit.floorlight.notifications.api.NotificationContracts.AnnouncementResponse;
import tn.esprit.floorlight.notifications.application.AnnouncementService;

/** Les annonces de l'administration (EXT-55), réservées à {@code announcements:send} ; chaque envoi est audité. */
@RestController
@RequestMapping("/api/v1/admin/announcements")
@Tag(name = "Administration")
public class AnnouncementController {

    private final AnnouncementService announcements;

    public AnnouncementController(AnnouncementService announcements) {
        this.announcements = announcements;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('announcements:send')")
    @Operation(operationId = "listAnnouncements", summary = "Les 50 dernières annonces envoyées")
    public List<AnnouncementResponse> history() {
        return announcements.history().stream().map(AnnouncementResponse::of).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('announcements:send')")
    @Operation(
            operationId = "sendAnnouncement",
            summary = "Envoyer une annonce à tous les comptes actifs, ou aux comptes d'un rôle")
    public AnnouncementResponse send(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody AnnouncementRequest request) {
        return AnnouncementResponse.of(
                announcements.send(Actors.of(jwt), request.audience(), request.title(), request.body()));
    }
}

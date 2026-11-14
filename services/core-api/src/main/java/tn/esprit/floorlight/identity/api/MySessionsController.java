package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.identity.application.ActiveSession;
import tn.esprit.floorlight.identity.application.MySessionsService;

/** Mes sessions ouvertes, depuis le profil (EXT-102) : les voir, fermer celle d'un autre appareil. */
@RestController
@RequestMapping("/api/v1/me/sessions")
@Tag(name = "Profil")
public class MySessionsController {

    private final MySessionsService sessions;

    MySessionsController(MySessionsService sessions) {
        this.sessions = sessions;
    }

    @Schema(description = "Une session ouverte : une connexion et ses rafraîchissements")
    public record SessionResponse(
            UUID id,

            @Schema(
                    types = {"string", "null"},
                    description = "« Chrome sur macOS » ; nul si l'appareil n'est pas connu")
            String deviceLabel,

            Instant startedAt,
            Instant lastActiveAt,

            @Schema(description = "La session de ce navigateur")
            boolean isCurrent) {

        static SessionResponse of(ActiveSession session) {
            return new SessionResponse(
                    session.id(),
                    session.deviceLabel(),
                    session.startedAt(),
                    session.lastActiveAt(),
                    session.isCurrent());
        }
    }

    @GetMapping
    @Operation(operationId = "listMySessions", summary = "Mes sessions ouvertes, la plus récente d'abord")
    public List<SessionResponse> list(@AuthenticationPrincipal Jwt jwt) {
        return sessions.list(CurrentUser.idOf(jwt), sessionOf(jwt)).stream()
                .map(SessionResponse::of)
                .toList();
    }

    @DeleteMapping("/{sessionId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            operationId = "closeMySession",
            summary = "Fermer la session d'un autre appareil (celle de ce navigateur : « Se déconnecter »)")
    public void close(@PathVariable UUID sessionId, @AuthenticationPrincipal Jwt jwt) {
        sessions.close(CurrentUser.idOf(jwt), sessionId, sessionOf(jwt));
    }

    @Schema(description = "Le nombre de sessions fermées")
    public record ClosedSessionsResponse(int closed) {}

    @DeleteMapping
    @Operation(operationId = "closeMyOtherSessions", summary = "Fermer toutes mes sessions sauf celle de ce navigateur")
    public ClosedSessionsResponse closeOthers(@AuthenticationPrincipal Jwt jwt) {
        return new ClosedSessionsResponse(sessions.closeOthers(CurrentUser.idOf(jwt), sessionOf(jwt)));
    }

    /** La session de ce navigateur, écrite dans le jeton d'accès ; nulle pour un jeton d'avant ce champ. */
    private static UUID sessionOf(Jwt jwt) {
        String sid = jwt.getClaimAsString("sid");
        return sid == null ? null : UUID.fromString(sid);
    }
}

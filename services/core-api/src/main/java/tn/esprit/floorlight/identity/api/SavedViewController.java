package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.identity.application.SavedViewService;
import tn.esprit.floorlight.identity.application.SavedViewService.StoredView;
import tn.esprit.floorlight.identity.domain.SavedViewScreen;

/**
 * Mes vues enregistrées des écrans d'administration (refonte 2, ADR-022 D11). Les permissions
 * viennent du jeton d'accès signé ; le serveur vérifie l'accès à l'écran de chaque vue.
 */
@RestController
@RequestMapping("/api/v1/me/saved-views")
@Tag(name = "Profil")
@SecurityRequirement(name = "bearerAuth")
public class SavedViewController {

    private final SavedViewService savedViews;

    public SavedViewController(SavedViewService savedViews) {
        this.savedViews = savedViews;
    }

    record SaveViewRequest(
            @NotNull SavedViewScreen screen,

            @Schema(example = "Clients verrouillés") @NotBlank @Size(max = SavedViewService.MAX_NAME_LENGTH)
            String name,

            @Schema(description = "État de l'écran : filtres, colonnes, tri (objet JSON, 4 000 octets au plus)")
            @NotNull
            Map<String, Object> state) {}

    record SavedViewResponse(
            UUID id, SavedViewScreen screen, String name, Map<String, Object> state, Instant createdAt) {

        static SavedViewResponse from(StoredView view) {
            return new SavedViewResponse(view.id(), view.screen(), view.name(), view.state(), view.createdAt());
        }
    }

    @GetMapping
    @Operation(
            operationId = "listMySavedViews",
            summary = "Mes vues enregistrées d'un écran, de la plus ancienne à la plus récente")
    public List<SavedViewResponse> listMySavedViews(
            @AuthenticationPrincipal Jwt jwt, @RequestParam SavedViewScreen screen) {
        return savedViews.viewsOf(CurrentUser.idOf(jwt), permissionsOf(jwt), screen).stream()
                .map(SavedViewResponse::from)
                .toList();
    }

    @PostMapping
    @Operation(
            operationId = "saveMyView",
            summary = "Enregistrer l'état d'un écran sous un nom (20 vues par écran au plus)")
    public ResponseEntity<SavedViewResponse> saveMyView(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody SaveViewRequest request) {
        StoredView view = savedViews.save(
                CurrentUser.idOf(jwt), permissionsOf(jwt), request.screen(), request.name(), request.state());
        return ResponseEntity.created(URI.create("/api/v1/me/saved-views/" + view.id()))
                .body(SavedViewResponse.from(view));
    }

    @DeleteMapping("/{viewId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(operationId = "deleteMyView", summary = "Effacer une de mes vues enregistrées")
    public void deleteMyView(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID viewId) {
        savedViews.delete(CurrentUser.idOf(jwt), viewId);
    }

    private static Set<String> permissionsOf(Jwt jwt) {
        List<String> permissions = jwt.getClaimAsStringList("permissions");
        return permissions == null ? Set.of() : Set.copyOf(permissions);
    }
}

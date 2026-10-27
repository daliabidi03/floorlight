package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.net.URI;
import java.time.Clock;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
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
import tn.esprit.floorlight.identity.api.AccountContracts.AccountResponse;
import tn.esprit.floorlight.identity.api.AdminUserContracts.InviteUserRequest;
import tn.esprit.floorlight.identity.api.AdminUserContracts.PermissionResponse;
import tn.esprit.floorlight.identity.api.AdminUserContracts.RoleResponse;
import tn.esprit.floorlight.identity.api.AdminUserContracts.RolesRequest;
import tn.esprit.floorlight.identity.api.AdminUserContracts.StatusRequest;
import tn.esprit.floorlight.identity.api.AdminUserContracts.UserPageResponse;
import tn.esprit.floorlight.identity.application.AccountView;
import tn.esprit.floorlight.identity.application.InvitationService;
import tn.esprit.floorlight.identity.application.UserAdministrationService;
import tn.esprit.floorlight.identity.application.UserPage;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.AccountType;
import tn.esprit.floorlight.identity.domain.Role;

/**
 * Administration des comptes et des rôles (ADM-01, SEC-02, CTX-01). Lecture : permission
 * {@code user:read} ; modification : {@code user:manage}. Vérifié côté serveur à chaque appel.
 */
@RestController
@RequestMapping("/api/v1/admin")
@Tag(name = "Administration — utilisateurs")
@SecurityRequirement(name = "bearerAuth")
public class AdminUserController {

    private static final String DEFAULT_PAGE_SIZE = "20";

    private final UserAdministrationService administrationService;
    private final InvitationService invitationService;
    private final Clock clock;

    public AdminUserController(
            UserAdministrationService administrationService, InvitationService invitationService, Clock clock) {
        this.administrationService = administrationService;
        this.invitationService = invitationService;
        this.clock = clock;
    }

    @GetMapping("/users")
    @PreAuthorize("hasAuthority('user:read')")
    @Operation(
            operationId = "searchUsers",
            summary = "Rechercher des comptes (pseudonyme, ou e-mail exact) et filtrer par type, rôle, statut")
    public UserPageResponse searchUsers(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) AccountType accountType,
            @RequestParam(required = false) Role role,
            @RequestParam(required = false) AccountStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = DEFAULT_PAGE_SIZE) int size) {
        UserPage result = administrationService.search(query, accountType, role, status, page, size);
        return new UserPageResponse(
                result.users().stream().map(this::response).toList(),
                result.page(),
                result.size(),
                result.totalCount());
    }

    @GetMapping("/users/{userId}")
    @PreAuthorize("hasAuthority('user:read')")
    @Operation(operationId = "getUser", summary = "Détail d'un compte")
    public AccountResponse getUser(@PathVariable UUID userId) {
        return response(administrationService.details(userId));
    }

    @PostMapping("/users")
    @PreAuthorize("hasAuthority('user:manage')")
    @Operation(
            operationId = "inviteUser",
            summary = "Inviter un collaborateur (il choisira son mot de passe par e-mail)")
    public ResponseEntity<AccountResponse> inviteUser(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody InviteUserRequest request) {
        AccountView invited = invitationService.invite(
                CurrentUser.actorOf(jwt), request.email(), request.displayName(), request.roles());
        return ResponseEntity.created(
                        URI.create("/api/v1/admin/users/" + invited.account().id()))
                .body(response(invited));
    }

    @PostMapping("/users/{userId}/invitation")
    @PreAuthorize("hasAuthority('user:manage')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(operationId = "resendInvitation", summary = "Renvoyer l'e-mail d'invitation")
    public void resendInvitation(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID userId) {
        invitationService.resendInvitation(CurrentUser.actorOf(jwt), userId);
    }

    @PutMapping("/users/{userId}/roles")
    @PreAuthorize("hasAuthority('user:manage')")
    @Operation(operationId = "changeUserRoles", summary = "Remplacer les rôles d'un compte")
    public AccountResponse changeUserRoles(
            @AuthenticationPrincipal Jwt jwt, @PathVariable UUID userId, @Valid @RequestBody RolesRequest request) {
        return response(administrationService.changeRoles(CurrentUser.actorOf(jwt), userId, request.roles()));
    }

    @PutMapping("/users/{userId}/status")
    @PreAuthorize("hasAuthority('user:manage')")
    @Operation(operationId = "changeUserStatus", summary = "Activer ou désactiver un compte")
    public AccountResponse changeUserStatus(
            @AuthenticationPrincipal Jwt jwt, @PathVariable UUID userId, @Valid @RequestBody StatusRequest request) {
        return response(administrationService.changeStatus(CurrentUser.actorOf(jwt), userId, request.status()));
    }

    @PostMapping("/users/{userId}/unlock")
    @PreAuthorize("hasAuthority('user:manage')")
    @Operation(operationId = "unlockUser", summary = "Déverrouiller un compte bloqué après des échecs de connexion")
    public AccountResponse unlockUser(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID userId) {
        return response(administrationService.unlock(CurrentUser.actorOf(jwt), userId));
    }

    @PostMapping("/users/{userId}/totp-reset")
    @PreAuthorize("hasAuthority('user:manage')")
    @Operation(operationId = "resetUserTotp", summary = "Réinitialiser la double authentification (téléphone perdu)")
    public AccountResponse resetUserTotp(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID userId) {
        return response(administrationService.resetTotp(CurrentUser.actorOf(jwt), userId));
    }

    @GetMapping("/roles")
    @PreAuthorize("hasAuthority('user:read')")
    @Operation(operationId = "listRoles", summary = "Rôles et leurs permissions fines")
    public List<RoleResponse> listRoles() {
        return administrationService.roles().stream()
                .map(role -> new RoleResponse(
                        role.role(),
                        role.label(),
                        role.description(),
                        role.permissions().stream().sorted().toList()))
                .sorted((first, second) -> first.code().compareTo(second.code()))
                .toList();
    }

    @GetMapping("/permissions")
    @PreAuthorize("hasAuthority('user:read')")
    @Operation(operationId = "listPermissions", summary = "Catalogue des permissions fines")
    public List<PermissionResponse> listPermissions() {
        return administrationService.permissions().stream()
                .map(permission -> new PermissionResponse(permission.code(), permission.description()))
                .sorted((first, second) -> first.code().compareTo(second.code()))
                .toList();
    }

    private AccountResponse response(AccountView view) {
        return AccountResponse.from(view, clock.instant());
    }
}

package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.net.URI;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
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
import tn.esprit.floorlight.identity.api.AdminUserContracts.BulkOutcomeResponse;
import tn.esprit.floorlight.identity.api.AdminUserContracts.BulkUserActionRequest;
import tn.esprit.floorlight.identity.api.AdminUserContracts.BulkUserActionResponse;
import tn.esprit.floorlight.identity.api.AdminUserContracts.DeleteUserRequest;
import tn.esprit.floorlight.identity.api.AdminUserContracts.InvitationLinkResponse;
import tn.esprit.floorlight.identity.api.AdminUserContracts.InviteUserRequest;
import tn.esprit.floorlight.identity.api.AdminUserContracts.InvitedUserResponse;
import tn.esprit.floorlight.identity.api.AdminUserContracts.PermissionResponse;
import tn.esprit.floorlight.identity.api.AdminUserContracts.RenameUserRequest;
import tn.esprit.floorlight.identity.api.AdminUserContracts.RoleResponse;
import tn.esprit.floorlight.identity.api.AdminUserContracts.RolesRequest;
import tn.esprit.floorlight.identity.api.AdminUserContracts.StatusRequest;
import tn.esprit.floorlight.identity.api.AdminUserContracts.UserPageResponse;
import tn.esprit.floorlight.identity.application.AccountView;
import tn.esprit.floorlight.identity.application.InvitationService;
import tn.esprit.floorlight.identity.application.UserAdministrationService;
import tn.esprit.floorlight.identity.application.UserAdministrationService.UserExport;
import tn.esprit.floorlight.identity.application.UserBulkActionService;
import tn.esprit.floorlight.identity.application.UserBulkActionService.BulkOutcome;
import tn.esprit.floorlight.identity.application.UserFilters;
import tn.esprit.floorlight.identity.application.UserPage;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.AccountType;
import tn.esprit.floorlight.identity.domain.Role;
import tn.esprit.floorlight.identity.domain.UserSort;
import tn.esprit.floorlight.shared.CsvDocument;
import tn.esprit.floorlight.shared.SortDirection;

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
    /** Nombre de comptes qui passent les filtres : plus que de lignes si l'export est tronqué. */
    static final String TOTAL_COUNT_HEADER = "X-Total-Count";

    private final UserAdministrationService administrationService;
    private final UserBulkActionService bulkActionService;
    private final InvitationService invitationService;
    private final Clock clock;

    public AdminUserController(
            UserAdministrationService administrationService,
            UserBulkActionService bulkActionService,
            InvitationService invitationService,
            Clock clock) {
        this.administrationService = administrationService;
        this.bulkActionService = bulkActionService;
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
            @Parameter(description = "Colonne du tri (les plus récents d'abord par défaut)")
                    @RequestParam(defaultValue = "CREATED")
                    UserSort.Field sort,
            @RequestParam(defaultValue = "DESC") SortDirection direction,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = DEFAULT_PAGE_SIZE) int size) {
        UserPage result = administrationService.search(
                new UserFilters(query, accountType, role, status), new UserSort(sort, direction), page, size);
        return new UserPageResponse(
                result.users().stream().map(this::response).toList(),
                result.page(),
                result.size(),
                result.totalCount());
    }

    record AccountsSummaryResponse(
            @Schema(description = "Comptes actifs de chaque rôle ; un compte à deux rôles compte dans les deux")
            Map<Role, Long> activeByRole,

            @Schema(description = "Comptes créés pendant les windowDays derniers jours")
            long createdRecently,

            int windowDays) {}

    @GetMapping("/users/summary")
    @PreAuthorize("hasAuthority('user:read')")
    @Operation(
            operationId = "getAccountsSummary",
            summary = "Les comptes en un coup d'œil : actifs par rôle, nouveaux inscrits (EXT-127)")
    public AccountsSummaryResponse accountsSummary() {
        UserAdministrationService.AccountsSummary summary = administrationService.summary();
        return new AccountsSummaryResponse(
                summary.activeByRole(), summary.createdRecently(), UserAdministrationService.NEW_ACCOUNTS_WINDOW_DAYS);
    }

    @GetMapping(value = "/users/export", produces = CsvDocument.MEDIA_TYPE)
    @PreAuthorize("hasAuthority('user:read')")
    @Operation(
            operationId = "exportUsers",
            summary = "Exporter en CSV les comptes qui passent les filtres (10 000 au plus), dans l'ordre du tri ;"
                    + " l'export est inscrit au journal d'audit")
    public ResponseEntity<String> exportUsers(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) String query,
            @RequestParam(required = false) AccountType accountType,
            @RequestParam(required = false) Role role,
            @RequestParam(required = false) AccountStatus status,
            @RequestParam(defaultValue = "CREATED") UserSort.Field sort,
            @RequestParam(defaultValue = "DESC") SortDirection direction) {
        UserExport export = administrationService.export(
                CurrentUser.actorOf(jwt),
                new UserFilters(query, accountType, role, status),
                new UserSort(sort, direction));
        return ResponseEntity.ok()
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename("comptes-floorlight.csv")
                                .build()
                                .toString())
                .header(TOTAL_COUNT_HEADER, String.valueOf(export.totalCount()))
                .contentType(MediaType.parseMediaType(CsvDocument.MEDIA_TYPE))
                .body(UsersCsv.of(export.users(), clock.instant()));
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
    public ResponseEntity<InvitedUserResponse> inviteUser(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody InviteUserRequest request) {
        InvitationService.Invited invited = invitationService.invite(
                CurrentUser.actorOf(jwt), request.email(), request.displayName(), request.roles());
        return ResponseEntity.created(URI.create(
                        "/api/v1/admin/users/" + invited.account().account().id()))
                .body(new InvitedUserResponse(response(invited.account()), invited.link()));
    }

    @PostMapping("/users/{userId}/invitation")
    @PreAuthorize("hasAuthority('user:manage')")
    @Operation(operationId = "resendInvitation", summary = "Renvoyer l'invitation (nouveau lien)")
    public InvitationLinkResponse resendInvitation(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID userId) {
        return new InvitationLinkResponse(invitationService.resendInvitation(CurrentUser.actorOf(jwt), userId));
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

    @PutMapping("/users/{userId}/display-name")
    @PreAuthorize("hasAuthority('user:manage')")
    @Operation(operationId = "renameUser", summary = "Modifier le pseudonyme d'un compte")
    public AccountResponse renameUser(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID userId,
            @Valid @RequestBody RenameUserRequest request) {
        return response(administrationService.rename(CurrentUser.actorOf(jwt), userId, request.displayName()));
    }

    @PostMapping("/users/{userId}/password-reset")
    @PreAuthorize("hasAuthority('user:manage')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            operationId = "sendUserPasswordReset",
            summary = "Envoyer au compte un lien de réinitialisation du mot de passe")
    public void sendUserPasswordReset(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID userId) {
        administrationService.sendPasswordReset(CurrentUser.actorOf(jwt), userId);
    }

    @DeleteMapping("/users/{userId}/sessions")
    @PreAuthorize("hasAuthority('user:manage')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(operationId = "revokeUserSessions", summary = "Déconnecter le compte de tous ses appareils")
    public void revokeUserSessions(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID userId) {
        administrationService.revokeSessions(CurrentUser.actorOf(jwt), userId);
    }

    @PostMapping("/users/{userId}/deletion")
    @PreAuthorize("hasAuthority('user:manage')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            operationId = "deleteUser",
            summary = "Supprimer un compte (données personnelles effacées, historique en ajout seul gardé)")
    public void deleteUser(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID userId,
            @Valid @RequestBody DeleteUserRequest request) {
        administrationService.delete(CurrentUser.actorOf(jwt), userId, request.confirmation());
    }

    @PostMapping("/users/bulk-actions")
    @PreAuthorize("hasAuthority('user:manage')")
    @Operation(
            operationId = "applyUserBulkAction",
            summary =
                    "Désactiver, réactiver, déverrouiller ou déconnecter plusieurs comptes ; résultat compte par compte")
    public BulkUserActionResponse applyUserBulkAction(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody BulkUserActionRequest request) {
        List<BulkOutcome> outcomes =
                bulkActionService.apply(CurrentUser.actorOf(jwt), request.action(), request.userIds());
        int doneCount = (int) outcomes.stream().filter(BulkOutcome::isDone).count();
        return new BulkUserActionResponse(
                outcomes.stream().map(BulkOutcomeResponse::of).toList(), doneCount, outcomes.size() - doneCount);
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

    @PostMapping("/role-previews/{role}")
    @PreAuthorize("hasAuthority('user:read')")
    @Operation(
            operationId = "openRolePreview",
            summary = "Ouvrir l'aperçu d'un rôle, en lecture seule : ses permissions, d'où se déduisent son menu et son"
                    + " tableau de bord ; chaque ouverture est inscrite au journal d'audit (EXT-127)")
    public RoleResponse openRolePreview(@AuthenticationPrincipal Jwt jwt, @PathVariable Role role) {
        var definition = administrationService.openRolePreview(CurrentUser.actorOf(jwt), role);
        return new RoleResponse(
                definition.role(),
                definition.label(),
                definition.description(),
                definition.permissions().stream().sorted().toList());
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

package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.time.Clock;
import java.util.List;
import java.util.Map;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.identity.api.AccountContracts.AccountDeletionRequest;
import tn.esprit.floorlight.identity.api.AccountContracts.AccountResponse;
import tn.esprit.floorlight.identity.api.AccountContracts.ChangePasswordRequest;
import tn.esprit.floorlight.identity.api.AccountContracts.PreferencesPayload;
import tn.esprit.floorlight.identity.api.AccountContracts.RenameRequest;
import tn.esprit.floorlight.identity.api.AccountContracts.TotpCodeRequest;
import tn.esprit.floorlight.identity.api.AccountContracts.TotpDisableRequest;
import tn.esprit.floorlight.identity.api.AccountContracts.TotpSetupResponse;
import tn.esprit.floorlight.identity.api.AuthContracts.AccessTokenResponse;
import tn.esprit.floorlight.identity.application.IdentityProperties;
import tn.esprit.floorlight.identity.application.ProfileService;
import tn.esprit.floorlight.identity.application.SessionTokens;
import tn.esprit.floorlight.identity.application.TotpEnrollmentService;
import tn.esprit.floorlight.identity.application.TotpEnrollmentService.TotpSetup;

/**
 * Profil de l'utilisateur connecté (SEC-01, SEC-05, EXT-08). Chaque route agit sur le compte
 * désigné par le jeton d'accès, jamais sur un identifiant fourni par le navigateur.
 */
@RestController
@RequestMapping("/api/v1/me")
@Tag(name = "Profil")
@SecurityRequirement(name = "bearerAuth")
public class ProfileController {

    private final ProfileService profileService;
    private final TotpEnrollmentService totpEnrollmentService;
    private final IdentityProperties properties;
    private final Clock clock;

    public ProfileController(
            ProfileService profileService,
            TotpEnrollmentService totpEnrollmentService,
            IdentityProperties properties,
            Clock clock) {
        this.profileService = profileService;
        this.totpEnrollmentService = totpEnrollmentService;
        this.properties = properties;
        this.clock = clock;
    }

    @GetMapping
    @Operation(operationId = "getMyProfile", summary = "Mon compte : pseudonyme, rôles, permissions, 2FA")
    public AccountResponse getMyProfile(@AuthenticationPrincipal Jwt jwt) {
        return AccountResponse.from(profileService.profile(CurrentUser.idOf(jwt)), clock.instant());
    }

    record MyPermissionResponse(String code, String description) {}

    @GetMapping("/permissions")
    @Operation(
            operationId = "listMyPermissions",
            summary = "Mes droits : chacune de mes permissions et ce qu'elle permet, en français simple (EXT-125)")
    public List<MyPermissionResponse> listMyPermissions(@AuthenticationPrincipal Jwt jwt) {
        return profileService.myPermissions(CurrentUser.idOf(jwt)).stream()
                .map(permission -> new MyPermissionResponse(permission.code(), permission.description()))
                .toList();
    }

    @PatchMapping
    @Operation(operationId = "renameMe", summary = "Changer mon pseudonyme")
    public AccountResponse renameMe(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody RenameRequest request) {
        return AccountResponse.from(
                profileService.rename(CurrentUser.idOf(jwt), request.displayName()), clock.instant());
    }

    @PutMapping("/password")
    @Operation(
            operationId = "changeMyPassword",
            summary = "Changer mon mot de passe ; mes autres sessions sont fermées, celle-ci est renouvelée")
    public ResponseEntity<AccessTokenResponse> changeMyPassword(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ChangePasswordRequest request) {
        SessionTokens tokens =
                profileService.changePassword(CurrentUser.idOf(jwt), request.currentPassword(), request.newPassword());
        return ResponseEntity.ok()
                .header(
                        HttpHeaders.SET_COOKIE,
                        RefreshCookie.of(tokens.refreshToken(), properties.refreshTokenLifetime()))
                .body(AccessTokenResponse.from(tokens));
    }

    @GetMapping("/preferences")
    @Operation(operationId = "getMyPreferences", summary = "Mes préférences : devise de référence, fuseau horaire")
    public PreferencesPayload getMyPreferences(@AuthenticationPrincipal Jwt jwt) {
        return PreferencesPayload.from(profileService.preferences(CurrentUser.idOf(jwt)));
    }

    @PutMapping("/preferences")
    @Operation(operationId = "updateMyPreferences", summary = "Enregistrer mes préférences")
    public PreferencesPayload updateMyPreferences(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PreferencesPayload request) {
        return PreferencesPayload.from(profileService.updatePreferences(
                CurrentUser.idOf(jwt), request.referenceCurrency(), request.timezone()));
    }

    @PostMapping("/totp/setup")
    @Operation(operationId = "startTotpSetup", summary = "Double authentification : générer un secret à scanner")
    public TotpSetupResponse startTotpSetup(@AuthenticationPrincipal Jwt jwt) {
        TotpSetup setup = totpEnrollmentService.startEnrollment(CurrentUser.idOf(jwt));
        return new TotpSetupResponse(setup.base32Secret(), setup.provisioningUri());
    }

    @PostMapping("/totp/enable")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(operationId = "enableTotp", summary = "Double authentification : activer avec un premier code")
    public void enableTotp(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody TotpCodeRequest request) {
        totpEnrollmentService.confirmEnrollment(CurrentUser.idOf(jwt), request.code());
    }

    @PostMapping("/totp/disable")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            operationId = "disableTotp",
            summary = "Double authentification : désactiver (mot de passe et code exigés)")
    public void disableTotp(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody TotpDisableRequest request) {
        totpEnrollmentService.disable(CurrentUser.idOf(jwt), request.password(), request.code());
    }

    @GetMapping("/export")
    @Operation(operationId = "exportMyData", summary = "Télécharger toutes mes données personnelles (JSON)")
    public ResponseEntity<Map<String, Object>> exportMyData(@AuthenticationPrincipal Jwt jwt) {
        Map<String, Object> export = profileService.exportPersonalData(CurrentUser.idOf(jwt));
        return ResponseEntity.ok()
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename("floorlight-mes-donnees.json")
                                .build()
                                .toString())
                .body(export);
    }

    @PostMapping("/deletion")
    @Operation(operationId = "deleteMyAccount", summary = "Supprimer mon compte et mes données personnelles")
    public ResponseEntity<Void> deleteMyAccount(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody AccountDeletionRequest request) {
        profileService.deleteAccount(CurrentUser.idOf(jwt), request.password(), request.totpCode());
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, RefreshCookie.cleared())
                .build();
    }
}

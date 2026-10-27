package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.identity.api.AuthContracts.AccessTokenResponse;
import tn.esprit.floorlight.identity.api.AuthContracts.EmailRequest;
import tn.esprit.floorlight.identity.api.AuthContracts.InvitationAcceptance;
import tn.esprit.floorlight.identity.api.AuthContracts.LoginRequest;
import tn.esprit.floorlight.identity.api.AuthContracts.LoginResponse;
import tn.esprit.floorlight.identity.api.AuthContracts.MessageResponse;
import tn.esprit.floorlight.identity.api.AuthContracts.PasswordResetConfirmation;
import tn.esprit.floorlight.identity.api.AuthContracts.RegisterRequest;
import tn.esprit.floorlight.identity.api.AuthContracts.TokenRequest;
import tn.esprit.floorlight.identity.api.AuthContracts.TotpLoginRequest;
import tn.esprit.floorlight.identity.application.AuthenticationService;
import tn.esprit.floorlight.identity.application.IdentityProperties;
import tn.esprit.floorlight.identity.application.InvitationService;
import tn.esprit.floorlight.identity.application.LoginOutcome;
import tn.esprit.floorlight.identity.application.PasswordResetService;
import tn.esprit.floorlight.identity.application.RegistrationService;
import tn.esprit.floorlight.identity.application.SessionTokens;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/** Routes publiques d'authentification (SEC-01) : inscription, connexion, session, mot de passe oublié. */
@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentification")
public class AuthController {

    private static final String CHECK_YOUR_INBOX =
            "Si l'adresse est valide, un e-mail vient de vous être envoyé. Pensez à vérifier vos courriers indésirables.";

    private final RegistrationService registrationService;
    private final AuthenticationService authenticationService;
    private final PasswordResetService passwordResetService;
    private final InvitationService invitationService;
    private final IdentityProperties properties;

    public AuthController(
            RegistrationService registrationService,
            AuthenticationService authenticationService,
            PasswordResetService passwordResetService,
            InvitationService invitationService,
            IdentityProperties properties) {
        this.registrationService = registrationService;
        this.authenticationService = authenticationService;
        this.passwordResetService = passwordResetService;
        this.invitationService = invitationService;
        this.properties = properties;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(
            operationId = "register",
            summary = "Créer un compte client ; un lien de confirmation est envoyé par e-mail")
    public MessageResponse register(@Valid @RequestBody RegisterRequest request) {
        registrationService.register(request.email(), request.displayName(), request.password());
        return new MessageResponse(CHECK_YOUR_INBOX);
    }

    @PostMapping("/email-verification")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(operationId = "verifyEmail", summary = "Confirmer l'adresse e-mail avec le jeton reçu")
    public void verifyEmail(@Valid @RequestBody TokenRequest request) {
        registrationService.verifyEmail(request.token());
    }

    @PostMapping("/email-verification/resend")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(operationId = "resendEmailVerification", summary = "Renvoyer le lien de confirmation de l'e-mail")
    public MessageResponse resendEmailVerification(@Valid @RequestBody EmailRequest request) {
        registrationService.resendVerification(request.email());
        return new MessageResponse(CHECK_YOUR_INBOX);
    }

    @PostMapping("/login")
    @Operation(
            operationId = "login",
            summary = "Se connecter ; si la double authentification est active, un code est ensuite demandé",
            responses = {
                @ApiResponse(responseCode = "200", description = "Connecté, ou code 2FA attendu"),
                @ApiResponse(
                        responseCode = "401",
                        description = "E-mail ou mot de passe incorrect, ou compte verrouillé"),
                @ApiResponse(responseCode = "403", description = "Adresse e-mail pas encore confirmée")
            })
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        return toResponse(authenticationService.login(request.email(), request.password()));
    }

    @PostMapping("/login/totp")
    @Operation(
            operationId = "loginWithTotp",
            summary = "Terminer une connexion avec le code de double authentification")
    public ResponseEntity<LoginResponse> loginWithTotp(@Valid @RequestBody TotpLoginRequest request) {
        return toResponse(authenticationService.completeTotpLogin(request.challengeToken(), request.code()));
    }

    private ResponseEntity<LoginResponse> toResponse(LoginOutcome outcome) {
        return switch (outcome) {
            case LoginOutcome.Authenticated authenticated ->
                ResponseEntity.ok()
                        .header(HttpHeaders.SET_COOKIE, refreshCookie(authenticated.tokens()))
                        .body(LoginResponse.authenticated(authenticated.tokens()));
            case LoginOutcome.TotpRequired totpRequired ->
                ResponseEntity.ok(LoginResponse.totpRequired(totpRequired.challengeToken()));
            case LoginOutcome.EmailNotVerified emailNotVerified ->
                throw new BusinessException(
                        Kind.FORBIDDEN,
                        "EMAIL_NOT_VERIFIED",
                        "Confirmez d'abord votre adresse e-mail : ouvrez le lien qui vous a été envoyé.");
            case LoginOutcome.Rejected rejected ->
                throw new BusinessException(
                        Kind.AUTHENTICATION_FAILED,
                        "INVALID_CREDENTIALS",
                        "E-mail, mot de passe ou code incorrect. Après 5 échecs, le compte est verrouillé 15 minutes.");
        };
    }

    @PostMapping("/refresh")
    @Operation(
            operationId = "refreshSession",
            summary = "Obtenir un nouveau jeton d'accès grâce au cookie de session (rotation du cookie)",
            responses = @ApiResponse(responseCode = "401", description = "Session expirée ou révoquée"))
    public ResponseEntity<AccessTokenResponse> refreshSession(
            @CookieValue(name = RefreshCookie.NAME, required = false) String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            throw sessionExpired();
        }
        SessionTokens tokens = authenticationService.refresh(refreshToken).orElseThrow(AuthController::sessionExpired);
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, refreshCookie(tokens))
                .body(AccessTokenResponse.from(tokens));
    }

    private static BusinessException sessionExpired() {
        return new BusinessException(
                Kind.AUTHENTICATION_FAILED, "SESSION_EXPIRED", "Votre session a expiré : reconnectez-vous.");
    }

    @PostMapping("/logout")
    @Operation(operationId = "logout", summary = "Se déconnecter : la session est révoquée et le cookie effacé")
    public ResponseEntity<Void> logout(@CookieValue(name = RefreshCookie.NAME, required = false) String refreshToken) {
        if (refreshToken != null && !refreshToken.isBlank()) {
            authenticationService.logout(refreshToken);
        }
        return ResponseEntity.noContent()
                .header(HttpHeaders.SET_COOKIE, RefreshCookie.cleared())
                .build();
    }

    @PostMapping("/password-reset/request")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(operationId = "requestPasswordReset", summary = "Mot de passe oublié : recevoir un lien par e-mail")
    public MessageResponse requestPasswordReset(@Valid @RequestBody EmailRequest request) {
        passwordResetService.requestReset(request.email());
        return new MessageResponse(CHECK_YOUR_INBOX);
    }

    @PostMapping("/password-reset/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(operationId = "confirmPasswordReset", summary = "Choisir un nouveau mot de passe avec le lien reçu")
    public void confirmPasswordReset(@Valid @RequestBody PasswordResetConfirmation request) {
        passwordResetService.confirmReset(request.token(), request.newPassword());
    }

    @PostMapping("/invitations/accept")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(operationId = "acceptInvitation", summary = "Collaborateur invité : choisir son mot de passe")
    public void acceptInvitation(@Valid @RequestBody InvitationAcceptance request) {
        invitationService.accept(request.token(), request.password());
    }

    private String refreshCookie(SessionTokens tokens) {
        return RefreshCookie.of(tokens.refreshToken(), properties.refreshTokenLifetime());
    }
}

package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Comparator;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.identity.api.AuthContracts.LoginResponse;
import tn.esprit.floorlight.identity.api.SocialLoginContracts.LinkConfirmationRequest;
import tn.esprit.floorlight.identity.api.SocialLoginContracts.OidcProviderResponse;
import tn.esprit.floorlight.identity.api.SocialLoginContracts.OidcStartResponse;
import tn.esprit.floorlight.identity.api.SocialLoginContracts.TicketRequest;
import tn.esprit.floorlight.identity.application.EmailChangeService;
import tn.esprit.floorlight.identity.application.SocialLoginService;
import tn.esprit.floorlight.identity.application.SocialLoginService.Returned;
import tn.esprit.floorlight.identity.domain.OidcProvider;
import tn.esprit.floorlight.identity.domain.OidcRequest;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * La connexion avec un fournisseur OpenID Connect (EXT-50, ADR-051 D1), ouverte à tous comme les
 * autres routes d'authentification. Le retour du fournisseur ne pose aucune session : il renvoie le
 * navigateur vers la page {@code /auth/social} de Floorlight, avec un ticket dans le fragment.
 */
@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentification")
public class SocialLoginController {

    /** Le cookie qui lie une demande au navigateur qui l'a commencée (ADR-051 D1). */
    static final String BINDING_COOKIE = "floorlight_oidc";

    static final String BINDING_PATH = "/api/v1/auth/oidc";

    private final SocialLoginService socialLogin;
    private final EmailChangeService emailChange;
    private final LoginResponder responder;
    private final String publicUrl;

    public SocialLoginController(
            SocialLoginService socialLogin,
            EmailChangeService emailChange,
            LoginResponder responder,
            @Value("${floorlight.mail.public-url}") String publicUrl) {
        this.socialLogin = socialLogin;
        this.emailChange = emailChange;
        this.responder = responder;
        this.publicUrl = publicUrl;
    }

    @GetMapping("/oidc/providers")
    @Operation(operationId = "listOidcProviders", summary = "Les fournisseurs configurés : un bouton chacun")
    public List<OidcProviderResponse> providers() {
        return socialLogin.providers().stream()
                .sorted(Comparator.naturalOrder())
                .map(OidcProviderResponse::of)
                .toList();
    }

    @PostMapping("/oidc/{provider}/start")
    @Operation(
            operationId = "startOidcLogin",
            summary = "Commencer une connexion chez un fournisseur (code + PKCE) : l'adresse où aller")
    public ResponseEntity<OidcStartResponse> start(@PathVariable String provider) {
        SocialLoginService.Started started = socialLogin.start(providerOf(provider), OidcRequest.Intent.LOGIN, null);
        return startedResponse(started);
    }

    @RequestMapping(
            path = "/oidc/{provider}/callback",
            method = {RequestMethod.GET, RequestMethod.POST})
    @Operation(
            operationId = "returnFromOidcProvider",
            summary = "Retour du fournisseur (GET, ou POST pour Apple) : renvoie vers la page de Floorlight")
    public ResponseEntity<Void> callback(
            @PathVariable String provider,
            @RequestParam(required = false) String code,
            @RequestParam(required = false) String state,
            @RequestParam(required = false) String error,
            @CookieValue(name = BINDING_COOKIE, required = false) String binding) {
        Returned returned = socialLogin.returned(providerOf(provider), code, state, error, binding);
        return ResponseEntity.status(HttpStatus.FOUND)
                .header(HttpHeaders.LOCATION, publicUrl + "/auth/social#" + fragmentOf(returned))
                .header(HttpHeaders.SET_COOKIE, clearedBinding())
                .build();
    }

    @PostMapping("/oidc/complete")
    @Operation(
            operationId = "completeOidcLogin",
            summary = "Échanger le ticket du retour : connecté, ou code 2FA attendu")
    public ResponseEntity<LoginResponse> complete(@Valid @RequestBody TicketRequest request, HttpServletRequest http) {
        return responder.respond(socialLogin.complete(request.ticket(), DeviceOfRequest.of(http)));
    }

    @PostMapping("/oidc/links/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(operationId = "confirmAccountLink", summary = "Confirmer une liaison depuis le lien reçu par e-mail")
    public void confirmLink(@Valid @RequestBody LinkConfirmationRequest request) {
        socialLogin.confirmLink(request.token());
    }

    @PostMapping("/email-change/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            operationId = "confirmEmailChange",
            summary = "Confirmer une nouvelle adresse depuis le lien reçu à cette adresse")
    public void confirmEmailChange(@Valid @RequestBody LinkConfirmationRequest request) {
        emailChange.confirm(request.token());
    }

    static ResponseEntity<OidcStartResponse> startedResponse(SocialLoginService.Started started) {
        String cookie = ResponseCookie.from(BINDING_COOKIE, started.binding())
                .httpOnly(true)
                .secure(true)
                // Apple revient par un POST venu d'un autre site : SameSite=None, sinon le cookie manque
                .sameSite("None")
                .path(BINDING_PATH)
                .maxAge(OidcRequest.LIFETIME)
                .build()
                .toString();
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, cookie)
                .body(new OidcStartResponse(started.authorizationUrl()));
    }

    static OidcProvider providerOf(String code) {
        return OidcProvider.fromCode(code)
                .orElseThrow(
                        () -> new BusinessException(Kind.NOT_FOUND, "OIDC_PROVIDER_UNKNOWN", "Fournisseur inconnu."));
    }

    private static String clearedBinding() {
        return ResponseCookie.from(BINDING_COOKIE, "")
                .httpOnly(true)
                .secure(true)
                .sameSite("None")
                .path(BINDING_PATH)
                .maxAge(Duration.ZERO)
                .build()
                .toString();
    }

    /** Le fragment n'est jamais envoyé au serveur ni écrit dans ses journaux. */
    static String fragmentOf(Returned returned) {
        return switch (returned) {
            case Returned.Ticket ticket -> "ticket=" + ticket.value();
            case Returned.LinkPending pending -> "outcome=link-pending&email=" + encode(pending.emailHint());
            case Returned.AccountPending pending -> "outcome=account-pending";
            case Returned.AlreadyLinked linked -> "outcome=already-linked";
            case Returned.Failed failed -> "outcome=failed&code=" + failed.code();
        };
    }

    private static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }
}

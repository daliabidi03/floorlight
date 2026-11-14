package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.identity.api.SocialLoginContracts.EmailChangeRequest;
import tn.esprit.floorlight.identity.api.SocialLoginContracts.ExternalIdentityResponse;
import tn.esprit.floorlight.identity.api.SocialLoginContracts.OidcStartResponse;
import tn.esprit.floorlight.identity.application.EmailChangeService;
import tn.esprit.floorlight.identity.application.SocialLoginService;
import tn.esprit.floorlight.identity.domain.OidcRequest;

/**
 * Les comptes reliés et l'adresse e-mail, depuis le profil (EXT-50, EXT-52) : relier un fournisseur
 * (toujours confirmé par e-mail), délier, changer d'adresse (confirmé à la nouvelle adresse).
 */
@RestController
@RequestMapping("/api/v1/me")
@Tag(name = "Profil")
public class ExternalIdentityController {

    private final SocialLoginService socialLogin;
    private final EmailChangeService emailChange;
    private final TestProviderGate testProviderGate;

    ExternalIdentityController(
            SocialLoginService socialLogin, EmailChangeService emailChange, TestProviderGate testProviderGate) {
        this.socialLogin = socialLogin;
        this.emailChange = emailChange;
        this.testProviderGate = testProviderGate;
    }

    @GetMapping("/external-identities")
    @Operation(
            operationId = "listMyExternalIdentities",
            summary = "Mes comptes reliés (Google, Microsoft, Facebook, X, Apple)")
    public List<ExternalIdentityResponse> links(@AuthenticationPrincipal Jwt jwt) {
        return socialLogin.linksOf(userOf(jwt)).stream()
                .map(ExternalIdentityResponse::of)
                .toList();
    }

    @PostMapping("/external-identities/{provider}/start")
    @Operation(
            operationId = "startAccountLink",
            summary = "Relier un fournisseur : l'adresse où aller ; la liaison sera confirmée par e-mail")
    public ResponseEntity<OidcStartResponse> startLink(
            @PathVariable String provider,
            @AuthenticationPrincipal Jwt jwt,
            @Parameter(hidden = true) @RequestHeader(name = TestProviderGate.HEADER, required = false) String testKey,
            @Parameter(description = SocialLoginController.PAGE_ORIGIN_DESCRIPTION)
                    @RequestHeader(name = SocialLoginController.PAGE_ORIGIN, required = false)
                    String pageOrigin,
            @Parameter(hidden = true) @RequestHeader(name = HttpHeaders.ORIGIN, required = false) String origin) {
        return SocialLoginController.startedResponse(socialLogin.start(
                SocialLoginController.providerOf(provider),
                OidcRequest.Intent.LINK,
                userOf(jwt),
                testProviderGate.allows(testKey),
                SocialLoginController.pageOriginOf(pageOrigin, origin)));
    }

    @DeleteMapping("/external-identities/{linkId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            operationId = "unlinkExternalIdentity",
            summary = "Délier un fournisseur (refusé s'il est le seul moyen d'entrer dans le compte)")
    public void unlink(@PathVariable UUID linkId, @AuthenticationPrincipal Jwt jwt) {
        socialLogin.unlink(userOf(jwt), linkId);
    }

    @PostMapping("/email-change")
    @ResponseStatus(HttpStatus.ACCEPTED)
    @Operation(
            operationId = "requestEmailChange",
            summary = "Changer d'adresse : un lien part à la nouvelle adresse, un avis à l'ancienne")
    public void requestEmailChange(@Valid @RequestBody EmailChangeRequest request, @AuthenticationPrincipal Jwt jwt) {
        emailChange.request(userOf(jwt), request.newEmail(), request.currentPassword());
    }

    private static UUID userOf(Jwt jwt) {
        return CurrentUser.idOf(jwt);
    }
}

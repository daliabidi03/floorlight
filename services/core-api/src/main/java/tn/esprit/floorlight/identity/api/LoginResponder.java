package tn.esprit.floorlight.identity.api;

import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.identity.api.AuthContracts.LoginResponse;
import tn.esprit.floorlight.identity.application.IdentityProperties;
import tn.esprit.floorlight.identity.application.LoginOutcome;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Une connexion achevée, quelle que soit la porte (mot de passe, code 2FA, fournisseur) : le jeton
 * d'accès dans la réponse, le jeton de rafraîchissement en cookie, ou le code 2FA demandé.
 */
@Component
class LoginResponder {

    private final IdentityProperties properties;

    LoginResponder(IdentityProperties properties) {
        this.properties = properties;
    }

    ResponseEntity<LoginResponse> respond(LoginOutcome outcome) {
        return switch (outcome) {
            case LoginOutcome.Authenticated authenticated ->
                ResponseEntity.ok()
                        .header(
                                HttpHeaders.SET_COOKIE,
                                RefreshCookie.of(
                                        authenticated.tokens().refreshToken(), properties.refreshTokenLifetime()))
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
}

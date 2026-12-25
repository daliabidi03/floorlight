package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import tn.esprit.floorlight.identity.application.SessionTokens;

/** Corps des requêtes et des réponses de l'authentification ({@code /api/v1/auth}). */
public final class AuthContracts {

    /** Longueur maximale d'une adresse e-mail (RFC 5321). */
    static final int MAX_EMAIL_LENGTH = 254;
    /** Laisse passer un mot de passe trop long jusqu'à la politique, qui l'explique. */
    static final int MAX_PASSWORD_INPUT_LENGTH = 1024;

    static final int MAX_TOKEN_LENGTH = 200;
    static final String TOTP_CODE_PATTERN = "\\d{6}";

    private AuthContracts() {}

    public record RegisterResponse(String message, boolean isConfirmationRequired) {}

    public record RegisterRequest(
            @NotBlank @Email(message = "Adresse e-mail invalide") @Size(max = MAX_EMAIL_LENGTH)
            String email,

            @NotBlank(message = "Le pseudonyme est obligatoire") @Size(max = 40)
            String displayName,

            @NotNull @Size(max = MAX_PASSWORD_INPUT_LENGTH) String password) {

        @Override
        public String toString() {
            return "RegisterRequest[masqué]";
        }
    }

    public record LoginRequest(
            @NotBlank @Size(max = MAX_EMAIL_LENGTH) String email,
            @NotBlank @Size(max = MAX_PASSWORD_INPUT_LENGTH) String password) {

        @Override
        public String toString() {
            return "LoginRequest[masqué]";
        }
    }

    public record TotpLoginRequest(
            @NotBlank @Size(max = MAX_TOKEN_LENGTH) String challengeToken,

            @NotBlank @Pattern(regexp = TOTP_CODE_PATTERN, message = "Le code contient 6 chiffres")
            String code) {}

    public record TokenRequest(
            @NotBlank @Size(max = MAX_TOKEN_LENGTH) String token) {}

    public record EmailRequest(
            @NotBlank @Email(message = "Adresse e-mail invalide") @Size(max = MAX_EMAIL_LENGTH)
            String email) {}

    public record PasswordResetConfirmation(
            @NotBlank @Size(max = MAX_TOKEN_LENGTH) String token,
            @NotNull @Size(max = MAX_PASSWORD_INPUT_LENGTH) String newPassword) {

        @Override
        public String toString() {
            return "PasswordResetConfirmation[masqué]";
        }
    }

    public record InvitationAcceptance(
            @NotBlank @Size(max = MAX_TOKEN_LENGTH) String token,
            @NotNull @Size(max = MAX_PASSWORD_INPUT_LENGTH) String password) {

        @Override
        public String toString() {
            return "InvitationAcceptance[masqué]";
        }
    }

    public enum LoginStatus {
        AUTHENTICATED,
        TOTP_REQUIRED
    }

    /**
     * Réponse de connexion : soit le jeton d'accès (le jeton de rafraîchissement est dans le cookie),
     * soit un jeton de défi à renvoyer avec le code de double authentification.
     */
    public record LoginResponse(
            LoginStatus status,
            @Schema(types = {"string", "null"}) String accessToken,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant accessTokenExpiresAt,

            @Schema(types = {"string", "null"}) String challengeToken) {

        static LoginResponse authenticated(SessionTokens tokens) {
            return new LoginResponse(
                    LoginStatus.AUTHENTICATED, tokens.accessToken(), tokens.accessTokenExpiresAt(), null);
        }

        static LoginResponse totpRequired(String challengeToken) {
            return new LoginResponse(LoginStatus.TOTP_REQUIRED, null, null, challengeToken);
        }
    }

    public record AccessTokenResponse(String accessToken, Instant accessTokenExpiresAt) {

        static AccessTokenResponse from(SessionTokens tokens) {
            return new AccessTokenResponse(tokens.accessToken(), tokens.accessTokenExpiresAt());
        }
    }

    public record MessageResponse(String message) {}
}

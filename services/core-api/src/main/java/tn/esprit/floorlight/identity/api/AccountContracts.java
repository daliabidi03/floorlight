package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.identity.application.AccountView;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.AccountType;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserPreferences;
import tn.esprit.floorlight.identity.domain.UserPreferences.ReferenceCurrency;
import tn.esprit.floorlight.identity.domain.UserPreferences.Theme;

/** Corps des requêtes et des réponses du profil ({@code /api/v1/me}) et de l'administration des comptes. */
public final class AccountContracts {

    private AccountContracts() {}

    /** Un compte tel que l'affichent le profil et l'écran « Utilisateurs & rôles ». */
    public record AccountResponse(
            UUID id,
            @Schema(types = {"string", "null"}) String email,
            String displayName,
            AccountType accountType,
            AccountStatus status,
            List<String> roles,
            List<String> permissions,
            boolean isTotpEnabled,
            boolean isLocked,

            @Schema(description = "Client de démonstration (task seed:demo, ADR-017), étiqueté « Démonstration »")
            boolean isDemo,

            @Schema(
                    description = "Compte de task seed (ADR-045) : il arrive avec des exemples créés par la"
                            + " plateforme, étiquetés « Exemple »")
            boolean isExampleAccount,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant lockedUntil,

            int failedLoginCount,
            Instant createdAt,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant lastLoginAt) {

        static AccountResponse from(AccountView view, Instant now) {
            UserAccount account = view.account();
            return new AccountResponse(
                    account.id(),
                    account.email().orElse(null),
                    account.displayName(),
                    account.accountType(),
                    account.status(),
                    account.roleCodes().stream().sorted().toList(),
                    view.permissions().stream().sorted().toList(),
                    account.isTotpEnabled(),
                    account.isLocked(now),
                    account.isDemo(),
                    DemoAccountsService.isSeedAccount(account.email().orElse(null)),
                    account.lockedUntil().filter(now::isBefore).orElse(null),
                    account.failedLoginCount(),
                    account.createdAt(),
                    account.lastLoginAt().orElse(null));
        }
    }

    public record RenameRequest(
            @NotBlank(message = "Le pseudonyme est obligatoire") @Size(max = 40)
            String displayName) {}

    public record ChangePasswordRequest(
            @NotNull @Size(max = AuthContracts.MAX_PASSWORD_INPUT_LENGTH)
            String currentPassword,

            @NotNull @Size(max = AuthContracts.MAX_PASSWORD_INPUT_LENGTH)
            String newPassword) {

        @Override
        public String toString() {
            return "ChangePasswordRequest[masqué]";
        }
    }

    /** {@code theme} vide : pas encore choisi, l'interface suit la préférence du système. */
    public record PreferencesPayload(
            @Schema(
                    types = {"string", "null"},
                    allowableValues = {"DARK", "LIGHT"})
            Theme theme,

            @NotNull ReferenceCurrency referenceCurrency,
            @NotBlank @Size(max = 64) String timezone) {

        static PreferencesPayload from(UserPreferences preferences) {
            return new PreferencesPayload(
                    preferences.theme().orElse(null), preferences.referenceCurrency(), preferences.timezone());
        }
    }

    public record TotpSetupResponse(String secret, String provisioningUri) {}

    public record TotpCodeRequest(
            @NotBlank @Pattern(regexp = AuthContracts.TOTP_CODE_PATTERN, message = "Le code contient 6 chiffres")
            String code) {}

    public record TotpDisableRequest(
            @NotNull @Size(max = AuthContracts.MAX_PASSWORD_INPUT_LENGTH)
            String password,

            @NotBlank @Pattern(regexp = AuthContracts.TOTP_CODE_PATTERN, message = "Le code contient 6 chiffres")
            String code) {

        @Override
        public String toString() {
            return "TotpDisableRequest[masqué]";
        }
    }

    /** Suppression du compte : mot de passe, et code 2FA si elle est active. */
    public record AccountDeletionRequest(
            @NotNull @Size(max = AuthContracts.MAX_PASSWORD_INPUT_LENGTH)
            String password,

            @Pattern(regexp = AuthContracts.TOTP_CODE_PATTERN, message = "Le code contient 6 chiffres")
            String totpCode) {

        @Override
        public String toString() {
            return "AccountDeletionRequest[masqué]";
        }
    }
}

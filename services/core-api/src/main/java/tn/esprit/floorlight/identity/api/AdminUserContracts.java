package tn.esprit.floorlight.identity.api;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import tn.esprit.floorlight.identity.api.AccountContracts.AccountResponse;
import tn.esprit.floorlight.identity.application.UserBulkActionService;
import tn.esprit.floorlight.identity.application.UserBulkActionService.BulkOutcome;
import tn.esprit.floorlight.identity.application.UserBulkActionService.BulkUserAction;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.Role;

/** Corps des requêtes et des réponses de l'écran « Utilisateurs et rôles » (ADM-01). */
public final class AdminUserContracts {

    private AdminUserContracts() {}

    public record UserPageResponse(List<AccountResponse> items, int page, int size, long totalCount) {}

    public record InviteUserRequest(
            @NotBlank @Email(message = "Adresse e-mail invalide") @Size(max = AuthContracts.MAX_EMAIL_LENGTH)
            String email,

            @NotBlank(message = "Le pseudonyme est obligatoire") @Size(max = 40)
            String displayName,

            @NotEmpty(message = "Choisissez au moins un rôle")
            Set<@NotNull Role> roles) {}

    public record InvitedUserResponse(
            @JsonUnwrapped AccountContracts.AccountResponse account,

            @Schema(
                    types = {"string", "null"},
                    description = "Lien à usage unique, valable 72 heures, donné seulement sans messagerie")
            String invitationLink) {}

    public record InvitationLinkResponse(
            @Schema(types = {"string", "null"}) String invitationLink) {}

    public record RolesRequest(
            @NotEmpty(message = "Choisissez au moins un rôle")
            Set<@NotNull Role> roles) {}

    public record StatusRequest(@NotNull AccountStatus status) {}

    public record RenameUserRequest(
            @NotBlank(message = "Le pseudonyme est obligatoire") @Size(max = 40)
            String displayName) {}

    public record DeleteUserRequest(
            @Schema(
                    description =
                            "Adresse e-mail du compte, recopiée pour confirmer (son pseudonyme si l'e-mail est effacé)")
            @NotBlank(message = "Recopiez l'adresse e-mail du compte")
            @Size(max = AuthContracts.MAX_EMAIL_LENGTH)
            String confirmation) {}

    public record BulkUserActionRequest(
            @NotNull BulkUserAction action,

            @NotEmpty(message = "Choisissez au moins un compte")
            @Size(max = UserBulkActionService.MAX_BULK_USERS, message = "100 comptes au plus par action groupée")
            List<@NotNull UUID> userIds) {}

    /** Ce qui est arrivé à un compte : fait, ou refusé avec le code et la raison de la règle. */
    public record BulkOutcomeResponse(
            UUID userId,
            boolean isDone,
            @Schema(types = {"string", "null"}) String code,
            @Schema(types = {"string", "null"}) String message) {

        static BulkOutcomeResponse of(BulkOutcome outcome) {
            return new BulkOutcomeResponse(outcome.userId(), outcome.isDone(), outcome.code(), outcome.message());
        }
    }

    public record BulkUserActionResponse(List<BulkOutcomeResponse> outcomes, int doneCount, int refusedCount) {}

    public record RoleResponse(Role code, String label, String description, List<String> permissions) {}

    public record PermissionResponse(String code, String description) {}
}

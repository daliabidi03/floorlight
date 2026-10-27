package tn.esprit.floorlight.identity.api;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Set;
import tn.esprit.floorlight.identity.api.AccountContracts.AccountResponse;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.Role;

/** Corps des requêtes et des réponses de l'écran « Utilisateurs & rôles » (ADM-01). */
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

    public record RolesRequest(
            @NotEmpty(message = "Choisissez au moins un rôle")
            Set<@NotNull Role> roles) {}

    public record StatusRequest(@NotNull AccountStatus status) {}

    public record RoleResponse(Role code, String label, String description, List<String> permissions) {}

    public record PermissionResponse(String code, String description) {}
}

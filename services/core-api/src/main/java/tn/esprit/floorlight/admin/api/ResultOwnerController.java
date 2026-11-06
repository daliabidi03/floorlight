package tn.esprit.floorlight.admin.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.identity.UserDirectory;

/**
 * Le pseudonyme de l'auteur de chaque résultat (ADM-08). Les résultats vivent dans les services
 * Python, qui ne connaissent que l'identifiant : seul core-api sait qui c'est. Permission
 * {@code results:read}, vérifiée côté serveur.
 */
@RestController
@RequestMapping("/api/v1/admin/result-owners")
@Tag(name = "Administration — résultats")
@SecurityRequirement(name = "bearerAuth")
public class ResultOwnerController {

    /** 200 résultats par service, trois services : un écran ne demande jamais plus. */
    private static final int MAX_OWNERS = 600;

    private final UserDirectory users;

    public ResultOwnerController(UserDirectory users) {
        this.users = users;
    }

    /** Les identifiants des auteurs : dans le corps, car une adresse n'en contiendrait pas 600. */
    public record ResultOwnersRequest(
            @NotNull @Size(max = MAX_OWNERS) List<@NotNull UUID> ids) {}

    public record ResultOwnerResponse(UUID id, String displayName) {}

    @PostMapping
    @PreAuthorize("hasAuthority('results:read')")
    @Operation(operationId = "listResultOwners", summary = "Le pseudonyme de l'auteur de chaque résultat")
    public List<ResultOwnerResponse> listResultOwners(@Valid @RequestBody ResultOwnersRequest request) {
        return users.displayNames(request.ids()).entrySet().stream()
                .map(entry -> new ResultOwnerResponse(entry.getKey(), entry.getValue()))
                .toList();
    }
}

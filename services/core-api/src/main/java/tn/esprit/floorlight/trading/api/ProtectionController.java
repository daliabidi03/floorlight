package tn.esprit.floorlight.trading.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.trading.api.OrderContracts.ProtectPositionRequest;
import tn.esprit.floorlight.trading.api.OrderContracts.ProtectionResponse;
import tn.esprit.floorlight.trading.application.ProtectionService;

/**
 * Protections des positions (RSK-03) : stop-loss, take-profit et stop suiveur, déclenchés
 * automatiquement. Chaque route agit sur les portefeuilles du compte désigné par le jeton.
 */
@RestController
@RequestMapping("/api/v1/protections")
@Tag(name = "Ordres")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('order:place')")
public class ProtectionController {

    private final ProtectionService protections;

    public ProtectionController(ProtectionService protections) {
        this.protections = protections;
    }

    @GetMapping
    @Operation(operationId = "listProtections", summary = "Protections en attente ou actives d'un portefeuille")
    public List<ProtectionResponse> listProtections(@AuthenticationPrincipal Jwt jwt, @RequestParam UUID portfolioId) {
        return protections.live(OrderController.ownerOf(jwt), portfolioId).stream()
                .map(ProtectionResponse::from)
                .toList();
    }

    @PutMapping
    @Operation(
            operationId = "protectPosition",
            summary = "Poser ou changer la protection d'une position ouverte (audité)")
    public ProtectionResponse protectPosition(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ProtectPositionRequest request) {
        return ProtectionResponse.from(protections.protect(
                OrderController.ownerOf(jwt),
                request.portfolioId(),
                request.symbol().strip(),
                request.levels()));
    }

    @DeleteMapping("/{protectionId}")
    @Operation(
            operationId = "removeProtection",
            summary = "Retirer une protection ; la position reste ouverte (audité)")
    public ProtectionResponse removeProtection(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID protectionId) {
        return ProtectionResponse.from(protections.remove(OrderController.ownerOf(jwt), protectionId));
    }
}

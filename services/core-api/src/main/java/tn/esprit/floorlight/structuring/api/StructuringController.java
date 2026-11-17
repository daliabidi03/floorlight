package tn.esprit.floorlight.structuring.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.risk.ModelRisk;
import tn.esprit.floorlight.structuring.api.StructuringContracts.AdoptPolicyRequest;
import tn.esprit.floorlight.structuring.api.StructuringContracts.CreateModelPortfolioRequest;
import tn.esprit.floorlight.structuring.api.StructuringContracts.ModelLineRequest;
import tn.esprit.floorlight.structuring.api.StructuringContracts.ModelPortfolioResponse;
import tn.esprit.floorlight.structuring.api.StructuringContracts.ModelRiskResponse;
import tn.esprit.floorlight.structuring.api.StructuringContracts.PolicyResponse;
import tn.esprit.floorlight.structuring.api.StructuringContracts.PolicyRuleRequest;
import tn.esprit.floorlight.structuring.api.StructuringContracts.ProposePolicyRequest;
import tn.esprit.floorlight.structuring.api.StructuringContracts.ReviewPolicyRequest;
import tn.esprit.floorlight.structuring.application.ModelPortfolioService;
import tn.esprit.floorlight.structuring.application.PolicyService;
import tn.esprit.floorlight.structuring.application.StructuringActor;

/**
 * La structuration (EXT-145, EXT-146) : portefeuilles modèles et politiques de diversification.
 * L'analyste construit et publie ; l'administration valide les politiques ; le trader lit ce qui est
 * publié et peut adopter une politique validée pour un de ses portefeuilles. Aucun ordre n'est passé.
 */
@RestController
@RequestMapping("/api/v1/structuring")
@Tag(name = "Structuration")
@SecurityRequirement(name = "bearerAuth")
public class StructuringController {

    private static final String MANAGE = "structuring:manage";
    private static final String APPROVE = "diversification_policy:approve";

    private final ModelPortfolioService models;
    private final PolicyService policies;

    public StructuringController(ModelPortfolioService models, PolicyService policies) {
        this.models = models;
        this.policies = policies;
    }

    @GetMapping("/model-portfolios")
    @PreAuthorize("hasAnyAuthority('structuring:manage', 'structuring:read')")
    @Operation(
            operationId = "listModelPortfolios",
            summary = "Portefeuilles modèles publiés, plus les miens si je structure (EXT-145)")
    public List<ModelPortfolioResponse> listModelPortfolios(@AuthenticationPrincipal Jwt jwt, Authentication auth) {
        UUID viewer = viewerOf(jwt);
        return models.visible(viewer, has(auth, MANAGE)).stream()
                .map(model -> ModelPortfolioResponse.from(model, viewer))
                .toList();
    }

    @PostMapping("/model-portfolios")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('structuring:manage')")
    @Operation(operationId = "createModelPortfolio", summary = "Construire un portefeuille modèle (EXT-145)")
    public ModelPortfolioResponse createModelPortfolio(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CreateModelPortfolioRequest request) {
        StructuringActor author = actorOf(jwt);
        return ModelPortfolioResponse.from(
                models.create(
                        author,
                        request.name(),
                        request.description(),
                        request.referenceCurrency(),
                        request.lines().stream().map(ModelLineRequest::line).toList()),
                author.id());
    }

    @PutMapping("/model-portfolios/{modelId}/publication")
    @PreAuthorize("hasAuthority('structuring:manage')")
    @Operation(operationId = "publishModelPortfolio", summary = "Publier un de mes portefeuilles modèles")
    public ModelPortfolioResponse publishModelPortfolio(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID modelId) {
        StructuringActor owner = actorOf(jwt);
        return ModelPortfolioResponse.from(models.setPublished(owner, modelId, true), owner.id());
    }

    @DeleteMapping("/model-portfolios/{modelId}/publication")
    @PreAuthorize("hasAuthority('structuring:manage')")
    @Operation(operationId = "unpublishModelPortfolio", summary = "Retirer la publication d'un de mes modèles")
    public ModelPortfolioResponse unpublishModelPortfolio(
            @AuthenticationPrincipal Jwt jwt, @PathVariable UUID modelId) {
        StructuringActor owner = actorOf(jwt);
        return ModelPortfolioResponse.from(models.setPublished(owner, modelId, false), owner.id());
    }

    @GetMapping("/model-portfolios/{modelId}/risk")
    @PreAuthorize("hasAnyAuthority('structuring:manage', 'structuring:read')")
    @Operation(
            operationId = "getModelPortfolioRisk",
            summary = "Risque et diversification d'un modèle, mesurés sur un nominal de 100 000 (EXT-145)")
    public ModelRiskResponse getModelPortfolioRisk(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID modelId) {
        return ModelRiskResponse.from(models.risk(viewerOf(jwt), modelId), ModelRisk.NOMINAL);
    }

    @GetMapping("/diversification-policies")
    @PreAuthorize("hasAnyAuthority('structuring:manage', 'structuring:read', 'diversification_policy:approve')")
    @Operation(
            operationId = "listDiversificationPolicies",
            summary = "Politiques de diversification : validées, plus les miennes ; toutes pour l'administration")
    public List<PolicyResponse> listDiversificationPolicies(@AuthenticationPrincipal Jwt jwt, Authentication auth) {
        UUID viewer = viewerOf(jwt);
        return policies.visible(viewer, has(auth, APPROVE)).stream()
                .map(policy -> PolicyResponse.from(policy, viewer))
                .toList();
    }

    @PostMapping("/diversification-policies")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('structuring:manage')")
    @Operation(operationId = "proposeDiversificationPolicy", summary = "Proposer une politique de diversification")
    public PolicyResponse proposeDiversificationPolicy(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ProposePolicyRequest request) {
        StructuringActor author = actorOf(jwt);
        return PolicyResponse.from(
                policies.propose(
                        author,
                        request.name(),
                        request.description(),
                        request.rules().stream().map(PolicyRuleRequest::rule).toList()),
                author.id());
    }

    @PostMapping("/diversification-policies/{policyId}/review")
    @PreAuthorize("hasAuthority('diversification_policy:approve')")
    @Operation(operationId = "reviewDiversificationPolicy", summary = "Valider ou refuser une politique proposée")
    public PolicyResponse reviewDiversificationPolicy(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID policyId,
            @Valid @RequestBody ReviewPolicyRequest request) {
        StructuringActor admin = actorOf(jwt);
        return PolicyResponse.from(policies.review(admin, policyId, request.isApproved(), request.note()), admin.id());
    }

    @PostMapping("/diversification-policies/{policyId}/adoptions")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAuthority('structuring:read') and hasAuthority('portfolio:manage')")
    @Operation(
            operationId = "adoptDiversificationPolicy",
            summary = "Adopter une politique validée : ses règles deviennent les limites d'un de mes portefeuilles")
    public void adoptDiversificationPolicy(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID policyId,
            @Valid @RequestBody AdoptPolicyRequest request) {
        policies.adopt(actorOf(jwt), policyId, request.portfolioId());
    }

    private static UUID viewerOf(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }

    private static StructuringActor actorOf(Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        return new StructuringActor(viewerOf(jwt), roles == null ? Set.of() : Set.copyOf(roles));
    }

    private static boolean has(Authentication auth, String authority) {
        return auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(authority::equals);
    }
}

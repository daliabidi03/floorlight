package tn.esprit.floorlight.portfolio.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.portfolio.ExecutionProvenance.PriceModes;
import tn.esprit.floorlight.portfolio.api.PerformanceContracts.PortfolioPerformanceResponse;
import tn.esprit.floorlight.portfolio.api.PortfolioContracts.AllocationResponse;
import tn.esprit.floorlight.portfolio.api.PortfolioContracts.OpenPortfolioRequest;
import tn.esprit.floorlight.portfolio.api.PortfolioContracts.PortfolioResponse;
import tn.esprit.floorlight.portfolio.api.PortfolioContracts.PortfolioTransactionResponse;
import tn.esprit.floorlight.portfolio.api.PortfolioContracts.PositionResponse;
import tn.esprit.floorlight.portfolio.api.PortfolioContracts.PositionStatus;
import tn.esprit.floorlight.portfolio.api.PortfolioContracts.RenamePortfolioRequest;
import tn.esprit.floorlight.portfolio.api.PortfolioContracts.SinceLastVisitResponse;
import tn.esprit.floorlight.portfolio.application.PerformanceService;
import tn.esprit.floorlight.portfolio.application.PortfolioOwner;
import tn.esprit.floorlight.portfolio.application.PortfolioService;
import tn.esprit.floorlight.portfolio.application.PortfolioSummary;
import tn.esprit.floorlight.portfolio.application.PortfolioVisitService;
import tn.esprit.floorlight.portfolio.application.PositionView;

/**
 * Portefeuilles virtuels de l'utilisateur connecté (TRD-04, OBJ-04, UI-03). Chaque route agit sur
 * les portefeuilles du compte désigné par le jeton d'accès ; celui d'un autre est introuvable.
 */
@RestController
@RequestMapping("/api/v1/portfolios")
@Tag(name = "Portefeuilles")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('portfolio:manage')")
public class PortfolioController {

    private final PortfolioService portfolios;
    private final PerformanceService performance;
    private final PortfolioVisitService visits;

    public PortfolioController(
            PortfolioService portfolios, PerformanceService performance, PortfolioVisitService visits) {
        this.portfolios = portfolios;
        this.performance = performance;
        this.visits = visits;
    }

    @PostMapping("/{portfolioId}/visits")
    @Operation(
            operationId = "recordPortfolioVisit",
            summary = "Noter la visite du tableau de bord ; répond ce qui a changé depuis la précédente")
    public SinceLastVisitResponse recordPortfolioVisit(
            @AuthenticationPrincipal Jwt jwt, @PathVariable UUID portfolioId) {
        return SinceLastVisitResponse.from(visits.record(ownerOf(jwt), portfolioId));
    }

    @GetMapping
    @Operation(operationId = "listPortfolios", summary = "Mes portefeuilles, du plus ancien au plus récent")
    public List<PortfolioResponse> listPortfolios(@AuthenticationPrincipal Jwt jwt) {
        List<PortfolioSummary> summaries = portfolios.list(ownerOf(jwt));
        Map<UUID, PriceModes> provenance = portfolios.provenanceOf(summaries);
        return summaries.stream()
                .map(summary -> PortfolioResponse.from(summary, provenance.getOrDefault(summary.id(), PriceModes.NONE)))
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            operationId = "openPortfolio",
            summary = "Ouvrir un portefeuille : nom, devise de référence, capital initial")
    public PortfolioResponse openPortfolio(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody OpenPortfolioRequest request) {
        return withProvenance(portfolios.open(
                ownerOf(jwt), request.name(), request.referenceCurrency(), new BigDecimal(request.initialCapital())));
    }

    @GetMapping("/{portfolioId}")
    @Operation(
            operationId = "getPortfolio",
            summary = "Un de mes portefeuilles : liquidités, valeur investie, valeur totale")
    public PortfolioResponse getPortfolio(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID portfolioId) {
        return withProvenance(portfolios.get(ownerOf(jwt), portfolioId));
    }

    @PatchMapping("/{portfolioId}")
    @Operation(operationId = "renamePortfolio", summary = "Renommer un de mes portefeuilles")
    public PortfolioResponse renamePortfolio(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID portfolioId,
            @Valid @RequestBody RenamePortfolioRequest request) {
        return withProvenance(portfolios.rename(ownerOf(jwt), portfolioId, request.name()));
    }

    @PostMapping("/{portfolioId}/reset")
    @Operation(
            operationId = "resetPortfolio",
            summary = "Réinitialiser : liquidités remises au capital initial, journal conservé")
    public PortfolioResponse resetPortfolio(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID portfolioId) {
        return withProvenance(portfolios.reset(ownerOf(jwt), portfolioId));
    }

    /** La réponse d'un portefeuille, avec les modes des prix de ses exécutions (ADR-107 D3). */
    private PortfolioResponse withProvenance(PortfolioSummary summary) {
        return PortfolioResponse.from(
                summary, portfolios.provenanceOf(List.of(summary)).getOrDefault(summary.id(), PriceModes.NONE));
    }

    @GetMapping("/{portfolioId}/performance")
    @Operation(
            operationId = "getPortfolioPerformance",
            summary = "Performance : courbe de valeur, rendements 1J à depuis le début, P&L réalisé et latent,"
                    + " comparaison à l'indice de référence (UI-05)")
    public PortfolioPerformanceResponse getPortfolioPerformance(
            @AuthenticationPrincipal Jwt jwt, @PathVariable UUID portfolioId) {
        return PortfolioPerformanceResponse.from(
                performance.performanceOf(ownerOf(jwt).id(), portfolioId));
    }

    @GetMapping("/{portfolioId}/positions")
    @Operation(
            operationId = "listPortfolioPositions",
            summary = "Positions ouvertes (au dernier cours et au taux du moment) ou fermées")
    public List<PositionResponse> listPortfolioPositions(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID portfolioId,
            @RequestParam(defaultValue = "OPEN") PositionStatus status) {
        PortfolioOwner owner = ownerOf(jwt);
        List<PositionView> positions = status == PositionStatus.OPEN
                ? portfolios.openPositions(owner, portfolioId)
                : portfolios.closedPositions(owner, portfolioId);
        return positions.stream().map(PositionResponse::from).toList();
    }

    @GetMapping("/{portfolioId}/allocation")
    @Operation(
            operationId = "getPortfolioAllocation",
            summary = "Répartition par classe d'actifs et par devise, liquidités comprises")
    public AllocationResponse getPortfolioAllocation(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID portfolioId) {
        return AllocationResponse.from(portfolios.allocation(ownerOf(jwt), portfolioId));
    }

    @GetMapping("/{portfolioId}/transactions")
    @Operation(
            operationId = "listPortfolioTransactions",
            summary = "Journal des mouvements de liquidités, du plus ancien au plus récent")
    public List<PortfolioTransactionResponse> listPortfolioTransactions(
            @AuthenticationPrincipal Jwt jwt, @PathVariable UUID portfolioId) {
        return portfolios.transactions(ownerOf(jwt), portfolioId).stream()
                .map(PortfolioTransactionResponse::from)
                .toList();
    }

    private static PortfolioOwner ownerOf(Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        return new PortfolioOwner(UUID.fromString(jwt.getSubject()), roles == null ? Set.of() : Set.copyOf(roles));
    }
}

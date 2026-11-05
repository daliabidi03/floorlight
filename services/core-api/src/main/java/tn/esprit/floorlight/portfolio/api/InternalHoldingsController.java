package tn.esprit.floorlight.portfolio.api;

import io.swagger.v3.oas.annotations.Hidden;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.portfolio.PortfolioHoldings;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.shared.InternalCallers;

/**
 * Composition d'un portefeuille pour ai-service (IA-PRD-02, ADR-028 D12). Route interne : réseau
 * Docker seulement, jamais routée par le gateway (ADR-002 D2). L'appelant présente le jeton de
 * service et le propriétaire : un portefeuille d'un autre compte n'existe pas pour lui.
 */
@RestController
@Hidden
public class InternalHoldingsController {

    static final String INTERNAL_CALLER_HEADER = "X-Internal-Token";

    private final PortfolioHoldings portfolioHoldings;
    private final InternalCallers internalCallers;

    public InternalHoldingsController(PortfolioHoldings portfolioHoldings, InternalCallers internalCallers) {
        this.portfolioHoldings = portfolioHoldings;
        this.internalCallers = internalCallers;
    }

    record HoldingResponse(
            String symbol, String assetClass, String exposureCurrency, BigDecimal quantity, BigDecimal value) {}

    record HoldingsResponse(
            UUID portfolioId,
            String referenceCurrency,
            BigDecimal cash,
            List<HoldingResponse> holdings,
            boolean isValuationComplete) {}

    @GetMapping("/internal/v1/portfolios/{portfolioId}/holdings")
    public HoldingsResponse holdings(
            @RequestHeader(name = INTERNAL_CALLER_HEADER, required = false) String presentedToken,
            @PathVariable UUID portfolioId,
            @RequestParam UUID ownerId) {
        if (!internalCallers.isTrusted(presentedToken)) {
            throw new BusinessException(
                    Kind.AUTHENTICATION_FAILED, "INTERNAL_CALLER_UNKNOWN", "Appelant interne inconnu.");
        }
        return portfolioHoldings
                .holdings(portfolioId, ownerId)
                .map(InternalHoldingsController::response)
                .orElseThrow(() ->
                        new BusinessException(Kind.NOT_FOUND, "PORTFOLIO_NOT_FOUND", "Ce portefeuille n'existe pas."));
    }

    private static HoldingsResponse response(HoldingsSnapshot snapshot) {
        return new HoldingsResponse(
                snapshot.portfolioId(),
                snapshot.referenceCurrency(),
                snapshot.cash(),
                snapshot.holdings().stream()
                        .map(holding -> new HoldingResponse(
                                holding.symbol(),
                                holding.assetClass(),
                                holding.exposureCurrency(),
                                holding.quantity(),
                                holding.value()))
                        .toList(),
                snapshot.isValuationComplete());
    }
}

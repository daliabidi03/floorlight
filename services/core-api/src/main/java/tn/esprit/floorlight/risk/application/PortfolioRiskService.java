package tn.esprit.floorlight.risk.application;

import java.util.UUID;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.portfolio.PortfolioHoldings;
import tn.esprit.floorlight.risk.domain.RiskCalculator;
import tn.esprit.floorlight.risk.domain.RiskCalculator.RiskCalculatorUnavailable;
import tn.esprit.floorlight.risk.domain.RiskQuery;
import tn.esprit.floorlight.risk.domain.RiskQuery.RiskHolding;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Indicateurs de risque d'un portefeuille de son propriétaire (RSK-02, UI-08) : sa composition du
 * moment, évaluée par market-engine sur l'historique des cours.
 */
@Service
public class PortfolioRiskService {

    private final PortfolioHoldings portfolios;
    private final RiskCalculator calculator;

    PortfolioRiskService(PortfolioHoldings portfolios, RiskCalculator calculator) {
        this.portfolios = portfolios;
        this.calculator = calculator;
    }

    public PortfolioRisk riskOf(UUID ownerId, UUID portfolioId) {
        HoldingsSnapshot snapshot = portfolios
                .holdings(portfolioId, ownerId)
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND,
                        "PORTFOLIO_NOT_FOUND",
                        "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + "."));
        RiskQuery query = new RiskQuery(
                snapshot.referenceCurrency(),
                snapshot.cash(),
                snapshot.holdings().stream()
                        .map(holding -> new RiskHolding(holding.symbol(), holding.quantity(), holding.value()))
                        .toList());
        try {
            return new PortfolioRisk(snapshot, calculator.report(query));
        } catch (RiskCalculatorUnavailable unavailable) {
            throw new BusinessException(
                    Kind.UNAVAILABLE,
                    "RISK_UNAVAILABLE",
                    "Le calcul du risque est indisponible pour le moment : réessayez dans un instant.");
        }
    }
}

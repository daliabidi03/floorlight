package tn.esprit.floorlight.risk.application;

import static tn.esprit.floorlight.risk.application.RiskInputs.compositionOf;
import static tn.esprit.floorlight.risk.application.RiskInputs.historicalLoss;
import static tn.esprit.floorlight.risk.application.RiskInputs.queryOf;
import static tn.esprit.floorlight.risk.application.RiskInputs.ratio;

import java.math.BigDecimal;
import java.time.Clock;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.portfolio.PortfolioHoldings;
import tn.esprit.floorlight.risk.domain.Composition;
import tn.esprit.floorlight.risk.domain.CurrentRiskLight;
import tn.esprit.floorlight.risk.domain.RiskCalculator;
import tn.esprit.floorlight.risk.domain.RiskCalculator.RiskCalculatorUnavailable;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Feu de risque du portefeuille tel qu'il est (RSK-01, ADR-013 D7) : sa composition au cours du
 * moment et sa VaR mesurée par market-engine, face à ses limites, celles de la plateforme comprises.
 * Rien n'est enregistré. Si market-engine ne répond pas, le feu juge les parts seules et le dit.
 */
@Service
public class PortfolioRiskLightService {

    private final PortfolioHoldings portfolios;
    private final RiskLimitService limits;
    private final RiskCalculator calculator;
    private final Clock clock;

    PortfolioRiskLightService(
            PortfolioHoldings portfolios, RiskLimitService limits, RiskCalculator calculator, Clock clock) {
        this.portfolios = portfolios;
        this.limits = limits;
        this.calculator = calculator;
        this.clock = clock;
    }

    public PortfolioRiskLight lightOf(UUID ownerId, UUID portfolioId) {
        HoldingsSnapshot snapshot = portfolios
                .holdings(portfolioId, ownerId)
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND,
                        "PORTFOLIO_NOT_FOUND",
                        "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + "."));
        Composition current = compositionOf(snapshot);
        Optional<BigDecimal> varRatio = current.holdings().isEmpty() ? Optional.empty() : measuredVar(current);
        return new PortfolioRiskLight(
                snapshot.referenceCurrency(),
                CurrentRiskLight.of(current, limits.effectiveRules(portfolioId), varRatio),
                clock.instant());
    }

    /** VaR historique 95 % à 1 jour en part de la valeur ; vide si l'historique est trop court ou sans réponse. */
    private Optional<BigDecimal> measuredVar(Composition current) {
        try {
            return historicalLoss(calculator.report(queryOf(current))).map(loss -> ratio(loss.valueAtRiskRatio()));
        } catch (RiskCalculatorUnavailable unavailable) {
            return Optional.empty();
        }
    }
}

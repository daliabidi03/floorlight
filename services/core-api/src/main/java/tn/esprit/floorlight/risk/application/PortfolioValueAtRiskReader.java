package tn.esprit.floorlight.risk.application;

import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.risk.PortfolioValueAtRisk;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.risk.domain.RiskReport.RiskStatus;
import tn.esprit.floorlight.risk.domain.RiskReport.VarMethod;

/** La VaR historique du rapport de risque du portefeuille (EXT-243, B.3). */
@Component
class PortfolioValueAtRiskReader implements PortfolioValueAtRisk {

    private final PortfolioRiskService risks;

    PortfolioValueAtRiskReader(PortfolioRiskService risks) {
        this.risks = risks;
    }

    @Override
    public Optional<ValueAtRisk> historicalOf(UUID ownerId, UUID portfolioId) {
        RiskReport report = risks.riskOf(ownerId, portfolioId).report();
        if (report.status() != RiskStatus.COMPLETE) {
            return Optional.empty();
        }
        return report.portfolio().stream()
                .flatMap(indicators -> indicators.losses().stream())
                .filter(loss -> loss.method() == VarMethod.HISTORICAL)
                .findFirst()
                .map(loss -> new ValueAtRisk(
                        report.confidence(),
                        report.horizonDays(),
                        loss.valueAtRisk(),
                        loss.valueAtRiskRatio(),
                        report.lastDay(),
                        report.marketMode(),
                        report.hasSyntheticHistory()));
    }
}

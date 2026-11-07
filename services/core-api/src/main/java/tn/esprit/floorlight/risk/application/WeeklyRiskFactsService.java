package tn.esprit.floorlight.risk.application;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.risk.WeeklyRiskFacts;
import tn.esprit.floorlight.risk.domain.RiskAlert;
import tn.esprit.floorlight.risk.domain.RiskAlertText;
import tn.esprit.floorlight.risk.domain.RiskAlerts;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.risk.domain.RiskReport.Loss;
import tn.esprit.floorlight.risk.domain.RiskReport.PortfolioIndicators;
import tn.esprit.floorlight.risk.domain.RiskReport.VarMethod;

/** Le risque d'un portefeuille à la date du rapport, et ses alertes de la semaine. */
@Service
@Transactional(readOnly = true)
class WeeklyRiskFactsService implements WeeklyRiskFacts {

    private static final int MAX_ALERTS = 50;

    private final PortfolioRiskService risk;
    private final RiskAlerts alerts;

    WeeklyRiskFactsService(PortfolioRiskService risk, RiskAlerts alerts) {
        this.risk = risk;
        this.alerts = alerts;
    }

    @Override
    public RiskWeek weekOf(UUID ownerId, UUID portfolioId, Instant start, Instant end) {
        RiskReport report = risk.riskOf(ownerId, portfolioId).report();
        Optional<PortfolioIndicators> indicators = report.portfolio();
        List<AlertLine> lines = alerts.findListed(portfolioId, start, MAX_ALERTS).stream()
                .filter(alert -> alert.openedAt().isBefore(end))
                .map(WeeklyRiskFactsService::lineOf)
                .toList();
        return new RiskWeek(
                report.status().name(),
                indicators.flatMap(WeeklyRiskFactsService::historicalVar),
                indicators.flatMap(PortfolioIndicators::annualizedVolatility),
                indicators.map(PortfolioIndicators::maxDrawdown),
                report.hasSyntheticHistory(),
                lines);
    }

    private static Optional<Double> historicalVar(PortfolioIndicators indicators) {
        return indicators.losses().stream()
                .filter(loss -> loss.method() == VarMethod.HISTORICAL)
                .findFirst()
                .map(Loss::valueAtRisk);
    }

    private static AlertLine lineOf(RiskAlert alert) {
        return new AlertLine(alert.openedAt(), RiskAlertText.message(alert), alert.isOpen());
    }
}

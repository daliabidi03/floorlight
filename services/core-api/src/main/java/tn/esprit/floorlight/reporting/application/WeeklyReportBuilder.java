package tn.esprit.floorlight.reporting.application;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import tn.esprit.floorlight.portfolio.WeeklyPortfolioFacts.PortfolioWeek;
import tn.esprit.floorlight.portfolio.WeeklyPortfolioFacts.PositionLine;
import tn.esprit.floorlight.reporting.domain.ReportWeek;
import tn.esprit.floorlight.reporting.domain.WeeklyReportContent;
import tn.esprit.floorlight.reporting.domain.WeeklyReportContent.AlertRow;
import tn.esprit.floorlight.reporting.domain.WeeklyReportContent.OrderRow;
import tn.esprit.floorlight.reporting.domain.WeeklyReportContent.Orders;
import tn.esprit.floorlight.reporting.domain.WeeklyReportContent.PositionRow;
import tn.esprit.floorlight.reporting.domain.WeeklyReportContent.Risk;
import tn.esprit.floorlight.reporting.domain.WeeklyReportContent.Summary;
import tn.esprit.floorlight.risk.WeeklyRiskFacts.RiskWeek;
import tn.esprit.floorlight.trading.WeeklyTradingFacts.ExecutedLine;

/** Assemble ce que trois modules ont dit de la semaine ; aucun chiffre n'est calculé ici. */
final class WeeklyReportBuilder {

    private WeeklyReportBuilder() {}

    static WeeklyReportContent contentOf(
            ReportWeek week,
            PortfolioWeek portfolio,
            List<ExecutedLine> executions,
            RiskWeek risk,
            boolean isDemoAccount,
            Instant generatedAt) {
        return new WeeklyReportContent(
                portfolio.name(),
                portfolio.referenceCurrency(),
                week.firstDay(),
                week.lastDay(),
                generatedAt,
                portfolio.marketMode(),
                portfolio.hasSyntheticHistory() || risk.hasSyntheticHistory(),
                isDemoAccount,
                summaryOf(portfolio),
                positionsOf(portfolio.positions()),
                portfolio.positions().size(),
                ordersOf(executions),
                riskOf(risk));
    }

    private static Summary summaryOf(PortfolioWeek portfolio) {
        return new Summary(
                portfolio.totalValue().toPlainString(),
                portfolio.cash().toPlainString(),
                portfolio.isValuationComplete(),
                portfolio.openingValue().orElse(null),
                portfolio.closingValue().orElse(null),
                portfolio.weekReturn().orElse(null),
                portfolio.benchmarkName(),
                portfolio.benchmarkReturn().orElse(null),
                portfolio.feesPaid().toPlainString());
    }

    private static List<PositionRow> positionsOf(List<PositionLine> positions) {
        return positions.stream()
                .sorted(Comparator.comparing(
                                (PositionLine line) -> line.marketValue().orElse(BigDecimal.ZERO))
                        .reversed())
                .limit(WeeklyReportContent.MAX_POSITIONS)
                .map(line -> new PositionRow(
                        line.symbol(),
                        line.quantity().toPlainString(),
                        line.currency(),
                        plain(line.marketValue()),
                        plain(line.unrealizedPnl())))
                .toList();
    }

    private static Orders ordersOf(List<ExecutedLine> executions) {
        int buys = (int) executions.stream().filter(ExecutedLine::isBuy).count();
        int automatic =
                (int) executions.stream().filter(ExecutedLine::isAutomatic).count();
        List<OrderRow> rows = executions.stream()
                .limit(WeeklyReportContent.MAX_ORDERS)
                .map(line -> new OrderRow(
                        line.executedAt(),
                        line.symbol(),
                        line.isBuy(),
                        line.quantity().toPlainString(),
                        line.price().toPlainString(),
                        line.currency(),
                        line.isAutomatic()))
                .toList();
        return new Orders(executions.size(), buys, executions.size() - buys, automatic, rows);
    }

    private static Risk riskOf(RiskWeek risk) {
        return new Risk(
                risk.status(),
                risk.historicalVar().orElse(null),
                risk.annualizedVolatility().orElse(null),
                risk.maxDrawdown().orElse(null),
                risk.hasSyntheticHistory(),
                risk.alerts().stream()
                        .map(alert -> new AlertRow(alert.openedAt(), alert.message(), alert.isStillOpen()))
                        .toList());
    }

    private static String plain(Optional<BigDecimal> amount) {
        return amount.map(BigDecimal::toPlainString).orElse(null);
    }
}

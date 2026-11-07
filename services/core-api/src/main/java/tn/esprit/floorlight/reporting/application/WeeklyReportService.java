package tn.esprit.floorlight.reporting.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.UserDirectory;
import tn.esprit.floorlight.portfolio.PortfolioLedger;
import tn.esprit.floorlight.portfolio.WeeklyPortfolioFacts;
import tn.esprit.floorlight.portfolio.WeeklyPortfolioFacts.PortfolioWeek;
import tn.esprit.floorlight.reporting.domain.ReportRenderer;
import tn.esprit.floorlight.reporting.domain.ReportWeek;
import tn.esprit.floorlight.reporting.domain.WeeklyReport;
import tn.esprit.floorlight.reporting.domain.WeeklyReportContent;
import tn.esprit.floorlight.reporting.domain.WeeklyReports;
import tn.esprit.floorlight.risk.WeeklyRiskFacts;
import tn.esprit.floorlight.risk.WeeklyRiskFacts.RiskWeek;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.trading.WeeklyTradingFacts;
import tn.esprit.floorlight.trading.WeeklyTradingFacts.ExecutedLine;
import tools.jackson.databind.json.JsonMapper;

/** Produire, ranger et rendre les rapports hebdomadaires (EXT-12, ADR-040 D5). */
@Service
public class WeeklyReportService {

    private final WeeklyReports reports;
    private final WeeklyPortfolioFacts portfolios;
    private final WeeklyTradingFacts trading;
    private final WeeklyRiskFacts risk;
    private final UserDirectory users;
    private final PortfolioLedger ledger;
    private final ReportRenderer renderer;
    private final JsonMapper jsonMapper;
    private final Clock clock;

    WeeklyReportService(
            WeeklyReports reports,
            WeeklyPortfolioFacts portfolios,
            WeeklyTradingFacts trading,
            WeeklyRiskFacts risk,
            UserDirectory users,
            PortfolioLedger ledger,
            ReportRenderer renderer,
            JsonMapper jsonMapper,
            Clock clock) {
        this.reports = reports;
        this.portfolios = portfolios;
        this.trading = trading;
        this.risk = risk;
        this.users = users;
        this.ledger = ledger;
        this.renderer = renderer;
        this.jsonMapper = jsonMapper;
        this.clock = clock;
    }

    /** Le rapport de la dernière semaine complète, produit s'il n'existe pas encore. */
    @Transactional
    public WeeklyReport lastWeekOf(UUID ownerId, UUID portfolioId) {
        requireOwned(ownerId, portfolioId);
        ReportWeek week = ReportWeek.lastCompleteAt(clock.instant());
        return produce(portfolioId, week)
                .orElseThrow(() -> new BusinessException(
                        Kind.RULE_VIOLATION,
                        "PORTFOLIO_TOO_RECENT",
                        "Ce portefeuille n'existait pas encore la semaine dernière : son premier"
                                + " rapport arrivera lundi prochain."));
    }

    /** Produit le rapport d'un portefeuille déjà ouvert à la fin de cette semaine. */
    @Transactional
    public Optional<WeeklyReport> produce(UUID portfolioId, ReportWeek week) {
        Optional<WeeklyReport> existing = reports.findByPortfolioAndWeek(portfolioId, week.firstDay());
        if (existing.isPresent()) {
            return existing;
        }
        return portfolios.weekOf(portfolioId, week.firstDay(), week.lastDay()).map(portfolio -> save(portfolio, week));
    }

    private WeeklyReport save(PortfolioWeek portfolio, ReportWeek week) {
        Instant now = clock.instant();
        UUID ownerId = portfolio.ownerId();
        List<ExecutedLine> executions =
                trading.executionsBetween(ownerId, portfolio.portfolioId(), week.start(), week.end());
        RiskWeek riskWeek = risk.weekOf(ownerId, portfolio.portfolioId(), week.start(), week.end());
        WeeklyReportContent content =
                WeeklyReportBuilder.contentOf(week, portfolio, executions, riskWeek, users.isDemoAccount(ownerId), now);
        return reports.save(new WeeklyReport(
                UUID.randomUUID(),
                portfolio.portfolioId(),
                ownerId,
                portfolio.name(),
                week,
                jsonMapper.writeValueAsString(content),
                now));
    }

    @Transactional(readOnly = true)
    public List<WeeklyReport> reportsOf(UUID ownerId) {
        return reports.findByOwner(ownerId);
    }

    /** Le PDF d'un rapport de son propriétaire. */
    @Transactional(readOnly = true)
    public RenderedReport pdfOf(UUID ownerId, UUID reportId) {
        WeeklyReport report = reports.findById(reportId)
                .filter(found -> found.ownerId().equals(ownerId))
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND, "REPORT_NOT_FOUND", "Aucun de vos rapports ne porte cet identifiant."));
        try {
            return new RenderedReport(report, renderer.render(report.content()));
        } catch (ReportRenderer.ReportRendererUnavailable unavailable) {
            throw new BusinessException(
                    Kind.UNAVAILABLE,
                    "REPORT_UNAVAILABLE",
                    "La rédaction du rapport est indisponible pour le moment : réessayez dans un instant.");
        }
    }

    private void requireOwned(UUID ownerId, UUID portfolioId) {
        if (ledger.account(portfolioId, ownerId).isEmpty()) {
            throw new BusinessException(
                    Kind.NOT_FOUND,
                    "PORTFOLIO_NOT_FOUND",
                    "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + ".");
        }
    }

    /** Un rapport et son PDF. */
    public record RenderedReport(WeeklyReport report, byte[] pdf) {}
}

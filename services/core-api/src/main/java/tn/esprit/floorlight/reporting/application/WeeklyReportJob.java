package tn.esprit.floorlight.reporting.application;

import java.time.Clock;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.portfolio.WeeklyPortfolioFacts;
import tn.esprit.floorlight.reporting.domain.ReportWeek;
import tn.esprit.floorlight.reporting.domain.WeeklyReports;
import tn.esprit.floorlight.shared.BusinessException;

/**
 * Produit les rapports sans action de l'utilisateur (EXT-12) : un portefeuille à chaque passage,
 * pour ne jamais tenir l'ordonnanceur partagé. Une plateforme arrêtée le lundi rattrape sa semaine
 * au redémarrage ; un calcul indisponible est retenté au tour suivant.
 */
@Component
public class WeeklyReportJob {

    private static final Logger LOGGER = LoggerFactory.getLogger(WeeklyReportJob.class);

    private final WeeklyReports reports;
    private final WeeklyPortfolioFacts portfolios;
    private final WeeklyReportService service;
    private final Clock clock;
    private final Deque<UUID> waiting = new ArrayDeque<>();
    private ReportWeek filledFor;

    WeeklyReportJob(WeeklyReports reports, WeeklyPortfolioFacts portfolios, WeeklyReportService service, Clock clock) {
        this.reports = reports;
        this.portfolios = portfolios;
        this.service = service;
        this.clock = clock;
    }

    /** Toutes les 5 secondes : mille portefeuilles en moins d'une heure et demie. */
    @Scheduled(cron = "${floorlight.reports.schedule:*/5 * * * * *}", zone = "UTC")
    public void produceNextReport() {
        ReportWeek week = ReportWeek.lastCompleteAt(clock.instant());
        if (!week.equals(filledFor) && waiting.isEmpty()) {
            fillQueue(week);
        }
        UUID next = waiting.poll();
        if (next == null) {
            return;
        }
        try {
            service.produce(next, week);
        } catch (BusinessException | DataIntegrityViolationException postponed) {
            LOGGER.info("rapport hebdomadaire reporté : {}", postponed.getMessage());
            filledFor = null;
        }
    }

    private void fillQueue(ReportWeek week) {
        Set<UUID> reported = reports.portfoliosReportedFor(week.firstDay());
        portfolios.personalPortfoliosOpenedBefore(week.end()).stream()
                .filter(portfolioId -> !reported.contains(portfolioId))
                .forEach(waiting::add);
        filledFor = week;
    }
}

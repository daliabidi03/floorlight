package tn.esprit.floorlight.reporting.infrastructure;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.reporting.domain.WeeklyReport;
import tn.esprit.floorlight.reporting.domain.WeeklyReports;

@Repository
class JpaWeeklyReports implements WeeklyReports {

    private final JpaWeeklyReportRepository repository;

    JpaWeeklyReports(JpaWeeklyReportRepository repository) {
        this.repository = repository;
    }

    @Override
    public WeeklyReport save(WeeklyReport report) {
        return repository.save(report);
    }

    @Override
    public Optional<WeeklyReport> findById(UUID id) {
        return repository.findById(id);
    }

    @Override
    public Optional<WeeklyReport> findByPortfolioAndWeek(UUID portfolioId, LocalDate firstDay) {
        return repository.findByPortfolioIdAndFirstDay(portfolioId, firstDay);
    }

    @Override
    public List<WeeklyReport> findByOwner(UUID ownerId) {
        return repository.findByOwnerIdOrderByFirstDayDescPortfolioNameAsc(ownerId);
    }

    @Override
    public Set<UUID> portfoliosReportedFor(LocalDate firstDay) {
        return repository.findPortfolioIdsByFirstDay(firstDay);
    }
}

package tn.esprit.floorlight.reporting.infrastructure;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import tn.esprit.floorlight.reporting.domain.WeeklyReport;

interface JpaWeeklyReportRepository extends JpaRepository<WeeklyReport, UUID> {

    Optional<WeeklyReport> findByPortfolioIdAndFirstDay(UUID portfolioId, LocalDate firstDay);

    List<WeeklyReport> findByOwnerIdOrderByFirstDayDescPortfolioNameAsc(UUID ownerId);

    @Query("select report.portfolioId from WeeklyReport report where report.firstDay = :firstDay")
    Set<UUID> findPortfolioIdsByFirstDay(@Param("firstDay") LocalDate firstDay);
}

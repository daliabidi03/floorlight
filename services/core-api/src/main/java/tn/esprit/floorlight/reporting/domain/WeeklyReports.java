package tn.esprit.floorlight.reporting.domain;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/** Les rapports produits (port ; implémentation JPA dans {@code infrastructure}). */
public interface WeeklyReports {

    WeeklyReport save(WeeklyReport report);

    Optional<WeeklyReport> findById(UUID id);

    Optional<WeeklyReport> findByPortfolioAndWeek(UUID portfolioId, LocalDate firstDay);

    /** Les rapports d'un propriétaire, du plus récent au plus ancien. */
    List<WeeklyReport> findByOwner(UUID ownerId);

    /** Les portefeuilles qui ont déjà leur rapport pour cette semaine. */
    Set<UUID> portfoliosReportedFor(LocalDate firstDay);
}

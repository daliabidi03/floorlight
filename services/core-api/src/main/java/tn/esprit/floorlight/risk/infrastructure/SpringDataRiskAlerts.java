package tn.esprit.floorlight.risk.infrastructure;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.risk.domain.RiskAlert;
import tn.esprit.floorlight.risk.domain.RiskAlerts;

@Repository
interface SpringDataRiskAlerts extends JpaRepository<RiskAlert, UUID>, RiskAlerts {

    @Override
    @Query("SELECT alert FROM RiskAlert alert WHERE alert.portfolioId = :portfolioId AND alert.resolvedAt IS NULL")
    List<RiskAlert> findOpen(UUID portfolioId);

    @Override
    @Query("SELECT alert FROM RiskAlert alert WHERE alert.resolvedAt IS NULL")
    List<RiskAlert> findAllOpen();

    @Query("SELECT alert FROM RiskAlert alert WHERE alert.portfolioId = :portfolioId"
            + " AND (alert.resolvedAt IS NULL OR alert.openedAt > :since)"
            + " ORDER BY CASE WHEN alert.resolvedAt IS NULL THEN 0 ELSE 1 END, alert.openedAt DESC")
    List<RiskAlert> findListedSince(UUID portfolioId, Instant since, Limit limit);

    @Override
    default List<RiskAlert> findListed(UUID portfolioId, Instant since, int limit) {
        return findListedSince(portfolioId, since, Limit.of(limit));
    }

    /** La version change aussi : un contrôle en cours ne peut pas effacer l'accusé de lecture. */
    @Override
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE RiskAlert alert SET alert.acknowledgedAt = COALESCE(alert.acknowledgedAt, :now),"
            + " alert.version = alert.version + 1"
            + " WHERE alert.id = :alertId AND alert.portfolioId = :portfolioId AND alert.ownerId = :ownerId")
    int acknowledge(UUID alertId, UUID portfolioId, UUID ownerId, Instant now);
}

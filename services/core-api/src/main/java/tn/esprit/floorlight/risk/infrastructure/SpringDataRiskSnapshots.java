package tn.esprit.floorlight.risk.infrastructure;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.risk.domain.RiskSnapshot;
import tn.esprit.floorlight.risk.domain.RiskSnapshots;

@Repository
interface SpringDataRiskSnapshots extends JpaRepository<RiskSnapshot, UUID>, RiskSnapshots {

    @Query("SELECT snapshot FROM RiskSnapshot snapshot WHERE snapshot.portfolioId = :portfolioId"
            + " AND snapshot.executedAt > :since ORDER BY snapshot.executedAt DESC")
    List<RiskSnapshot> findSince(UUID portfolioId, Instant since, Limit limit);

    @Override
    default List<RiskSnapshot> findRecent(UUID portfolioId, Instant since, int limit) {
        return findSince(portfolioId, since, Limit.of(limit));
    }
}

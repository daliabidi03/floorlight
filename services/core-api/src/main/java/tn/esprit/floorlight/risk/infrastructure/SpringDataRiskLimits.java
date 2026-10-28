package tn.esprit.floorlight.risk.infrastructure;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.risk.domain.RiskLimit;
import tn.esprit.floorlight.risk.domain.RiskLimits;

@Repository
interface SpringDataRiskLimits extends JpaRepository<RiskLimit, UUID>, RiskLimits {

    @Override
    @Query("SELECT limit FROM RiskLimit limit WHERE limit.portfolioId = :portfolioId ORDER BY limit.kind, limit.target")
    List<RiskLimit> findByPortfolio(UUID portfolioId);

    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("DELETE FROM RiskLimit limit WHERE limit.portfolioId = :portfolioId")
    void deleteByPortfolio(UUID portfolioId);

    @Override
    default void replace(UUID portfolioId, List<RiskLimit> limits) {
        deleteByPortfolio(portfolioId);
        saveAll(limits);
    }
}

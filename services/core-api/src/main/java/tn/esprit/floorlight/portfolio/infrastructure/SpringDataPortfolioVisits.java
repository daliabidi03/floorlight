package tn.esprit.floorlight.portfolio.infrastructure;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.floorlight.portfolio.domain.PortfolioVisit;
import tn.esprit.floorlight.portfolio.domain.PortfolioVisits;

/** Implémentation du port {@link PortfolioVisits} par Spring Data JPA. */
public interface SpringDataPortfolioVisits extends JpaRepository<PortfolioVisit, UUID>, PortfolioVisits {

    @Override
    default Optional<PortfolioVisit> findByPortfolio(UUID portfolioId) {
        return findById(portfolioId);
    }

    @Override
    default PortfolioVisit keep(PortfolioVisit visit) {
        return save(visit);
    }
}

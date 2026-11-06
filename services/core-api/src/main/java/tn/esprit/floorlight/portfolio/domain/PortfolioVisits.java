package tn.esprit.floorlight.portfolio.domain;

import java.util.Optional;
import java.util.UUID;

/** Dernière visite de chaque portefeuille. */
public interface PortfolioVisits {

    Optional<PortfolioVisit> findByPortfolio(UUID portfolioId);

    PortfolioVisit keep(PortfolioVisit visit);
}

package tn.esprit.floorlight.portfolio.domain;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Journal des mouvements, en ajout seul. */
public interface PortfolioTransactions {

    PortfolioTransaction append(PortfolioTransaction transaction);

    /** Du plus ancien au plus récent. */
    List<PortfolioTransaction> findByPortfolio(UUID portfolioId);

    /** Les mouvements de ces natures depuis un instant. */
    long countSince(UUID portfolioId, Instant since, List<TransactionKind> kinds);
}

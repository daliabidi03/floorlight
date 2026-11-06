package tn.esprit.floorlight.portfolio.infrastructure;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransaction;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransactions;
import tn.esprit.floorlight.portfolio.domain.TransactionKind;

/** Implémentation du port {@link PortfolioTransactions} par Spring Data JPA. */
public interface SpringDataPortfolioTransactions
        extends JpaRepository<PortfolioTransaction, UUID>, PortfolioTransactions {

    @Override
    default PortfolioTransaction append(PortfolioTransaction transaction) {
        return save(transaction);
    }

    @Override
    @Query("SELECT transaction FROM PortfolioTransaction transaction"
            + " WHERE transaction.portfolioId = :portfolioId ORDER BY transaction.sequence")
    List<PortfolioTransaction> findByPortfolio(@Param("portfolioId") UUID portfolioId);

    @Override
    @Query("SELECT count(transaction) FROM PortfolioTransaction transaction"
            + " WHERE transaction.portfolioId = :portfolioId AND transaction.occurredAt > :since"
            + " AND transaction.kind IN :kinds")
    long countSince(
            @Param("portfolioId") UUID portfolioId,
            @Param("since") Instant since,
            @Param("kinds") List<TransactionKind> kinds);
}

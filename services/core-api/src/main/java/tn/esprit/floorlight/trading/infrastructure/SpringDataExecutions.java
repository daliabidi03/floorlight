package tn.esprit.floorlight.trading.infrastructure;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import tn.esprit.floorlight.trading.domain.Execution;
import tn.esprit.floorlight.trading.domain.Executions;

/** Implémentation du port {@link Executions} par Spring Data JPA ; la base refuse toute modification. */
public interface SpringDataExecutions extends JpaRepository<Execution, UUID>, Executions {

    @Override
    default Execution append(Execution execution) {
        return save(execution);
    }

    @Override
    @Query("SELECT execution FROM Execution execution WHERE execution.orderId = :orderId ORDER BY execution.executedAt")
    List<Execution> findByOrder(@Param("orderId") UUID orderId);

    @Override
    @Query("SELECT execution FROM Execution execution WHERE execution.portfolioId = :portfolioId"
            + " AND execution.symbol = :symbol ORDER BY execution.executedAt, execution.id")
    List<Execution> findByPortfolioAndSymbol(@Param("portfolioId") UUID portfolioId, @Param("symbol") String symbol);
}

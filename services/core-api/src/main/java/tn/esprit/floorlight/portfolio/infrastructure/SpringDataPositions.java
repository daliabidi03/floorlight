package tn.esprit.floorlight.portfolio.infrastructure;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import tn.esprit.floorlight.portfolio.domain.Position;
import tn.esprit.floorlight.portfolio.domain.Positions;

/** Implémentation du port {@link Positions} par Spring Data JPA. */
public interface SpringDataPositions extends JpaRepository<Position, UUID>, Positions {

    @Override
    @Query("SELECT position FROM Position position WHERE position.portfolioId = :portfolioId"
            + " AND position.symbol = :symbol AND position.closedAt IS NULL")
    Optional<Position> findOpen(@Param("portfolioId") UUID portfolioId, @Param("symbol") String symbol);

    @Override
    @Query("SELECT position FROM Position position WHERE position.portfolioId = :portfolioId"
            + " AND position.closedAt IS NULL ORDER BY position.openedAt")
    List<Position> findOpenByPortfolio(@Param("portfolioId") UUID portfolioId);

    @Override
    @Query("SELECT position FROM Position position WHERE position.portfolioId = :portfolioId"
            + " ORDER BY position.openedAt DESC")
    List<Position> findByPortfolio(@Param("portfolioId") UUID portfolioId);

    @Override
    @Query("SELECT position FROM Position position WHERE position.closedAt IS NULL")
    List<Position> findAllOpen();

    @Override
    @Query("SELECT DISTINCT position.portfolioId FROM Position position WHERE position.closedAt IS NULL")
    List<UUID> findPortfolioIdsWithOpenPositions();

    @Override
    @Query("SELECT DISTINCT position.symbol FROM Position position WHERE position.closedAt IS NULL")
    List<String> findOpenSymbols();
}

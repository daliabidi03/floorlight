package tn.esprit.floorlight.portfolio.infrastructure;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import tn.esprit.floorlight.portfolio.domain.Portfolio;
import tn.esprit.floorlight.portfolio.domain.Portfolios;

/** Implémentation du port {@link Portfolios} par Spring Data JPA. */
public interface SpringDataPortfolios extends JpaRepository<Portfolio, UUID>, Portfolios {

    @Override
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT portfolio FROM Portfolio portfolio WHERE portfolio.id = :id")
    Optional<Portfolio> lockById(@Param("id") UUID id);

    @Override
    @Query("SELECT portfolio FROM Portfolio portfolio WHERE portfolio.ownerId = :ownerId ORDER BY portfolio.createdAt")
    List<Portfolio> findByOwner(@Param("ownerId") UUID ownerId);

    @Override
    @Query("SELECT portfolio FROM Portfolio portfolio WHERE portfolio.ownerId = :ownerId"
            + " AND portfolio.kind = tn.esprit.floorlight.portfolio.domain.PortfolioKind.EXAMPLE")
    Optional<Portfolio> findExampleByOwner(@Param("ownerId") UUID ownerId);

    @Override
    @Query("SELECT count(portfolio) FROM Portfolio portfolio WHERE portfolio.ownerId = :ownerId"
            + " AND portfolio.kind = tn.esprit.floorlight.portfolio.domain.PortfolioKind.PERSONAL")
    int countPersonalByOwner(@Param("ownerId") UUID ownerId);

    @Override
    @Query("SELECT count(portfolio) > 0 FROM Portfolio portfolio WHERE portfolio.ownerId = :ownerId"
            + " AND lower(portfolio.name) = lower(:name)")
    boolean existsByOwnerAndName(@Param("ownerId") UUID ownerId, @Param("name") String name);
}

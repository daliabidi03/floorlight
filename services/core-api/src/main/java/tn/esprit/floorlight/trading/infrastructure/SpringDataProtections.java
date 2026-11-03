package tn.esprit.floorlight.trading.infrastructure;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import tn.esprit.floorlight.trading.domain.Protection;
import tn.esprit.floorlight.trading.domain.ProtectionStatus;
import tn.esprit.floorlight.trading.domain.Protections;

/** Implémentation du port {@link Protections} par Spring Data JPA. */
public interface SpringDataProtections extends JpaRepository<Protection, UUID>, Protections {

    List<ProtectionStatus> LIVE = List.of(ProtectionStatus.WAITING_FOR_POSITION, ProtectionStatus.ACTIVE);

    @Query(
            "SELECT p FROM Protection p WHERE p.portfolioId = :portfolioId AND p.symbol = :symbol AND p.status IN :statuses")
    Optional<Protection> findByPortfolioSymbolAndStatus(
            @Param("portfolioId") UUID portfolioId,
            @Param("symbol") String symbol,
            @Param("statuses") Collection<ProtectionStatus> statuses);

    @Query("SELECT p FROM Protection p WHERE p.portfolioId = :portfolioId AND p.status IN :statuses ORDER BY p.symbol")
    List<Protection> findByPortfolioAndStatus(
            @Param("portfolioId") UUID portfolioId, @Param("statuses") Collection<ProtectionStatus> statuses);

    @Override
    @Query("SELECT p FROM Protection p WHERE p.portfolioId = :portfolioId ORDER BY p.createdAt")
    List<Protection> findByPortfolio(@Param("portfolioId") UUID portfolioId);

    @Query("SELECT p.id FROM Protection p WHERE p.symbol = :symbol AND p.status = :status ORDER BY p.createdAt")
    List<UUID> findIdsBySymbolAndStatus(@Param("symbol") String symbol, @Param("status") ProtectionStatus status);

    @Query("SELECT DISTINCT p.symbol FROM Protection p WHERE p.status = :status")
    List<String> findSymbolsByStatus(@Param("status") ProtectionStatus status);

    @Query("SELECT p FROM Protection p WHERE p.openingOrderId = :orderId AND p.status = :status")
    List<Protection> findByOpeningOrderAndStatus(
            @Param("orderId") UUID orderId, @Param("status") ProtectionStatus status);

    @Override
    default Optional<Protection> findLive(UUID portfolioId, String symbol) {
        return findByPortfolioSymbolAndStatus(portfolioId, symbol, LIVE);
    }

    @Override
    default List<Protection> findLiveByPortfolio(UUID portfolioId) {
        return findByPortfolioAndStatus(portfolioId, LIVE);
    }

    @Override
    default List<UUID> findActiveIdsBySymbol(String symbol) {
        return findIdsBySymbolAndStatus(symbol, ProtectionStatus.ACTIVE);
    }

    @Override
    default List<String> findActiveSymbols() {
        return findSymbolsByStatus(ProtectionStatus.ACTIVE);
    }

    @Override
    default List<Protection> findWaitingForOrder(UUID orderId) {
        return findByOpeningOrderAndStatus(orderId, ProtectionStatus.WAITING_FOR_POSITION);
    }
}

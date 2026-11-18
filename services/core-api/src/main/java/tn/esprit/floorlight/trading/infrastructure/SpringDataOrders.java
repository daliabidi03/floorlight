package tn.esprit.floorlight.trading.infrastructure;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import tn.esprit.floorlight.trading.domain.Order;
import tn.esprit.floorlight.trading.domain.OrderStatus;
import tn.esprit.floorlight.trading.domain.Orders;
import tn.esprit.floorlight.trading.domain.OwnerOrderActivity;
import tn.esprit.floorlight.trading.domain.PortfolioOrderCount;

/**
 * Implémentation du port {@link Orders} par Spring Data JPA. L'entité s'appelle « TradingOrder » en
 * JPQL : « Order » y est un mot réservé (ORDER BY).
 */
public interface SpringDataOrders extends JpaRepository<Order, UUID>, Orders {

    List<OrderStatus> ACTIVE = List.of(OrderStatus.PENDING, OrderStatus.PARTIALLY_FILLED);

    @Override
    @Query("SELECT o FROM TradingOrder o WHERE o.ownerId = :ownerId AND o.idempotencyKey = :key")
    Optional<Order> findByOwnerAndIdempotencyKey(@Param("ownerId") UUID ownerId, @Param("key") UUID idempotencyKey);

    @Override
    @Query("SELECT o FROM TradingOrder o WHERE o.portfolioId = :portfolioId ORDER BY o.createdAt DESC")
    List<Order> findByPortfolio(@Param("portfolioId") UUID portfolioId);

    @Query("SELECT o.id FROM TradingOrder o WHERE o.symbol = :symbol AND o.status IN :statuses ORDER BY o.createdAt")
    List<UUID> findIdsBySymbolAndStatus(
            @Param("symbol") String symbol, @Param("statuses") Collection<OrderStatus> statuses);

    @Query("SELECT o.id FROM TradingOrder o WHERE o.portfolioId = :portfolioId AND o.status IN :statuses")
    List<UUID> findIdsByPortfolioAndStatus(
            @Param("portfolioId") UUID portfolioId, @Param("statuses") Collection<OrderStatus> statuses);

    @Query("SELECT DISTINCT o.symbol FROM TradingOrder o WHERE o.status IN :statuses")
    List<String> findSymbolsByStatus(@Param("statuses") Collection<OrderStatus> statuses);

    @Query("SELECT o.id FROM TradingOrder o WHERE o.status IN :statuses AND o.expiresAt <= :now")
    List<UUID> findIdsByStatusExpiredAt(@Param("statuses") Collection<OrderStatus> statuses, @Param("now") Instant now);

    @Override
    default List<UUID> findActiveIdsBySymbol(String symbol) {
        return findIdsBySymbolAndStatus(symbol, ACTIVE);
    }

    @Override
    default List<UUID> findActiveIdsByPortfolio(UUID portfolioId) {
        return findIdsByPortfolioAndStatus(portfolioId, ACTIVE);
    }

    @Override
    default List<String> findActiveSymbols() {
        return findSymbolsByStatus(ACTIVE);
    }

    @Override
    default List<UUID> findActiveIdsExpiredAt(Instant now) {
        return findIdsByStatusExpiredAt(ACTIVE, now);
    }

    @Override
    @Query("SELECT new tn.esprit.floorlight.trading.domain.OwnerOrderActivity(o.ownerId,"
            + " SUM(CASE WHEN o.createdAt >= :since THEN 1L ELSE 0L END), MAX(o.createdAt))"
            + " FROM TradingOrder o GROUP BY o.ownerId")
    List<OwnerOrderActivity> activityByOwner(@Param("since") Instant since);

    @Override
    @Query("SELECT COUNT(o) FROM TradingOrder o WHERE o.portfolioId = :portfolioId AND o.createdAt >= :since")
    long countByPortfolioSince(@Param("portfolioId") UUID portfolioId, @Param("since") Instant since);

    @Override
    @Query("SELECT new tn.esprit.floorlight.trading.domain.PortfolioOrderCount(o.portfolioId, COUNT(o))"
            + " FROM TradingOrder o WHERE o.portfolioId IN :portfolioIds AND o.filledQuantity > 0"
            + " GROUP BY o.portfolioId")
    List<PortfolioOrderCount> executedCountByPortfolio(@Param("portfolioIds") Collection<UUID> portfolioIds);
}

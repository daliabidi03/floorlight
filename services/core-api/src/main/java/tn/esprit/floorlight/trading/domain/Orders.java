package tn.esprit.floorlight.trading.domain;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Les ordres, vus par le domaine (port ; implémentation JPA dans {@code infrastructure}). */
public interface Orders {

    Order save(Order order);

    Optional<Order> findById(UUID id);

    Optional<Order> findByOwnerAndIdempotencyKey(UUID ownerId, UUID idempotencyKey);

    List<Order> findByPortfolio(UUID portfolioId);

    /** Ordres en attente ou partiellement exécutés sur un instrument, du plus ancien au plus récent. */
    List<UUID> findActiveIdsBySymbol(String symbol);

    List<UUID> findActiveIdsByPortfolio(UUID portfolioId);

    /** Symboles qui ont au moins un ordre actif : seuls ceux-là sont évalués à chaque prix. */
    List<String> findActiveSymbols();

    /** Ordres « jour » encore actifs dont la séance est terminée. */
    List<UUID> findActiveIdsExpiredAt(Instant now);

    /** Une ligne par propriétaire : ses ordres depuis {@code since}, et son dernier ordre (ADM-09). */
    List<OwnerOrderActivity> activityByOwner(Instant since);

    /** Les ordres d'un portefeuille passés depuis {@code since} (garde-fou des concours, EXT-156). */
    long countByPortfolioSince(UUID portfolioId, Instant since);

    /** Par portefeuille, ses ordres au moins en partie exécutés (statistiques de l'Arène, EXT-155). */
    List<PortfolioOrderCount> executedCountByPortfolio(Collection<UUID> portfolioIds);
}

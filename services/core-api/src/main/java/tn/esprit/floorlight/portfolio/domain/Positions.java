package tn.esprit.floorlight.portfolio.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Positions des portefeuilles (port du domaine, réalisé par JPA). */
public interface Positions {

    Position save(Position position);

    Optional<Position> findOpen(UUID portfolioId, String symbol);

    List<Position> findOpenByPortfolio(UUID portfolioId);

    /** Écrit tout de suite : une position fermée libère sa place avant qu'une autre s'ouvre. */
    Position saveAndFlush(Position position);

    /** Ouvertes et fermées, de la plus récente à la plus ancienne. */
    List<Position> findByPortfolio(UUID portfolioId);

    /** Toutes les positions ouvertes de la plateforme, en une lecture (ADM-09). */
    List<Position> findAllOpen();

    /** Les portefeuilles qui ont au moins une position ouverte. */
    List<UUID> findPortfolioIdsWithOpenPositions();

    /** Les instruments détenus dans au moins une position ouverte. */
    List<String> findOpenSymbols();
}

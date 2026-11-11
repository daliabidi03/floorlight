package tn.esprit.floorlight.trading.domain;

import java.util.List;
import java.util.UUID;

/** Les exécutions, en ajout seul (port ; implémentation JPA dans {@code infrastructure}). */
public interface Executions {

    Execution append(Execution execution);

    List<Execution> findByOrder(UUID orderId);

    /** Les exécutions d'un instrument dans un portefeuille, de la plus ancienne à la plus récente. */
    List<Execution> findByPortfolioAndSymbol(UUID portfolioId, String symbol);
}

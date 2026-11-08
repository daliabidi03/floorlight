package tn.esprit.floorlight.portfolio.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Portefeuilles enregistrés (port du domaine, réalisé par JPA). */
public interface Portfolios {

    Portfolio save(Portfolio portfolio);

    /** Écrit tout de suite : l'inscription à un concours, en SQL, y fait référence dans la même transaction. */
    Portfolio saveAndFlush(Portfolio portfolio);

    Optional<Portfolio> findById(UUID id);

    /** Avec verrou pessimiste ({@code SELECT … FOR UPDATE}) : aucune double dépense (ADR-002 D6). */
    Optional<Portfolio> lockById(UUID id);

    List<Portfolio> findByOwner(UUID ownerId);

    /** Le portefeuille d'exemple du compte, s'il existe (un au plus, ADR-045). */
    Optional<Portfolio> findExampleByOwner(UUID ownerId);

    /** Tous les portefeuilles de la plateforme (statistiques de l'administration, ADM-09). */
    List<Portfolio> findAll();

    /** Portefeuilles personnels seulement : ceux des concours ne comptent pas dans la limite. */
    int countPersonalByOwner(UUID ownerId);

    boolean existsByOwnerAndName(UUID ownerId, String name);
}

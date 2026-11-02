package tn.esprit.floorlight.audit.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Consumer;

/** Lignes du journal d'audit (port du domaine, implémenté en JDBC dans l'infrastructure). */
public interface AuditEntries {

    /**
     * Réserve l'ajout jusqu'à la fin de la transaction : deux ajouts simultanés ne peuvent pas
     * s'accrocher à la même ligne précédente.
     */
    void lockForAppend();

    Optional<String> lastHash();

    /** Ajoute la ligne scellée et renvoie son numéro. */
    long insert(AuditEntry sealedEntry);

    /** Parcourt toute la chaîne dans l'ordre des numéros, sans la charger entièrement en mémoire. */
    void forEachInChainOrder(Consumer<AuditEntry> visitor);

    /** Une page de lignes filtrées, de la plus ancienne à la plus récente si {@code isOldestFirst}. */
    AuditPage search(AuditSearchCriteria criteria, boolean isOldestFirst, int page, int size);

    List<AuditEntry> findByActor(UUID actorId);
}

package tn.esprit.floorlight.identity.domain;

import java.util.List;
import java.util.UUID;

/** Listes de suivi (port du domaine, réalisé en SQL). */
public interface Watchlists {

    /** Plus grand nombre d'instruments suivis par un utilisateur (ADR-048 D1). */
    int MAX_ITEMS = 50;

    /** Les instruments suivis, du plus ancien au plus récent. */
    List<WatchlistItem> findAllOf(UUID userId);

    int count(UUID userId);

    /** Ajoute l'instrument ; sans effet s'il est déjà suivi. */
    void add(WatchlistItem item);

    void remove(UUID userId, String symbol);

    void deleteAllOf(UUID userId);
}

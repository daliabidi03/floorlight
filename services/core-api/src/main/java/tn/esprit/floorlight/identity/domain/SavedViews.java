package tn.esprit.floorlight.identity.domain;

import java.util.List;
import java.util.UUID;

/** Vues enregistrées (port du domaine, réalisé en SQL). */
public interface SavedViews {

    /** Les vues d'un écran, de la plus ancienne à la plus récente. */
    List<SavedView> findAll(UUID userId, SavedViewScreen screen);

    /** Toutes les vues d'un utilisateur (export de ses données). */
    List<SavedView> findAllOf(UUID userId);

    int count(UUID userId, SavedViewScreen screen);

    boolean isNameTaken(UUID userId, SavedViewScreen screen, String name);

    void add(SavedView view);

    /** Vrai si la vue existait et appartenait à cet utilisateur. */
    boolean delete(UUID viewId, UUID userId);

    void deleteAllOf(UUID userId);
}

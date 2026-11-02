package tn.esprit.floorlight.identity;

import java.util.Collection;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** API publique du module Identité : pseudonymes des utilisateurs, pour l'affichage (ex. journal d'audit). */
public interface UserDirectory {

    /** Pseudonyme de chaque identifiant connu ; les identifiants inconnus sont absents du résultat. */
    Map<UUID, String> displayNames(Collection<UUID> userIds);

    /** Les comptes dont le pseudonyme contient ce texte (sans casse), {@code limit} au plus. */
    Set<UUID> idsByDisplayNameFragment(String fragment, int limit);
}

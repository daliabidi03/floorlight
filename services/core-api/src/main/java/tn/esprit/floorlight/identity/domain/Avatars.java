package tn.esprit.floorlight.identity.domain;

import java.util.Optional;
import java.util.UUID;

/** Les photos de profil (port du domaine, réalisé en SQL). */
public interface Avatars {

    Optional<Avatar> findOf(UUID userId);

    /** Remplace la photo du compte, quelle qu'elle soit. */
    void save(Avatar avatar);

    void deleteOf(UUID userId);
}

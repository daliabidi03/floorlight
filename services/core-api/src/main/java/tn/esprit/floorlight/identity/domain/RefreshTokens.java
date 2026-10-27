package tn.esprit.floorlight.identity.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Jetons de rafraîchissement enregistrés (hachés). */
public interface RefreshTokens {

    /** Lu avec un verrou : deux rafraîchissements simultanés du même jeton s'exécutent l'un après l'autre. */
    Optional<RefreshToken> findByTokenHash(String tokenHash);

    List<RefreshToken> findByFamilyId(UUID familyId);

    List<RefreshToken> findByUserId(UUID userId);

    RefreshToken save(RefreshToken token);
}

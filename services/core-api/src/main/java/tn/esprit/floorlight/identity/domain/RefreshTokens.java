package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Jetons de rafraîchissement enregistrés (hachés). */
public interface RefreshTokens {

    /** Lu avec un verrou : deux rafraîchissements simultanés du même jeton s'exécutent l'un après l'autre. */
    Optional<RefreshToken> findByTokenHash(String tokenHash);

    Optional<RefreshToken> findById(UUID id);

    List<RefreshToken> findByFamilyId(UUID familyId);

    List<RefreshToken> findByUserId(UUID userId);

    /** Jetons remplacés avant {@code limit} qui gardent encore la paire remise à leur rotation. */
    List<RefreshToken> findHoldingAnIssuedPairRotatedBefore(Instant limit);

    RefreshToken save(RefreshToken token);

    /**
     * Efface les jetons expirés avant {@code limit} (rétention, ADR-018 D7). Un jeton encore désigné
     * comme successeur par un jeton gardé reste : la clé étrangère ne serait plus respectée.
     *
     * @return le nombre de jetons effacés
     */
    int deleteExpiredBefore(Instant limit);
}

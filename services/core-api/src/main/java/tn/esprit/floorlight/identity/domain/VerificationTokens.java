package tn.esprit.floorlight.identity.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Jetons à usage unique enregistrés (hachés). */
public interface VerificationTokens {

    Optional<VerificationToken> findByTokenHash(String tokenHash);

    List<VerificationToken> findByUserId(UUID userId);

    VerificationToken save(VerificationToken token);
}

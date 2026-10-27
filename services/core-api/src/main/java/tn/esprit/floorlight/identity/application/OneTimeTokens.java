package tn.esprit.floorlight.identity.application;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.identity.domain.OpaqueToken;
import tn.esprit.floorlight.identity.domain.TokenPurpose;
import tn.esprit.floorlight.identity.domain.VerificationToken;
import tn.esprit.floorlight.identity.domain.VerificationTokens;

/** Jetons à usage unique envoyés par e-mail : un nouveau jeton annule les précédents du même usage. */
@Component
class OneTimeTokens {

    private final VerificationTokens verificationTokens;
    private final SecureRandom random = new SecureRandom();

    OneTimeTokens(VerificationTokens verificationTokens) {
        this.verificationTokens = verificationTokens;
    }

    /** Émet un jeton et renvoie sa valeur, à envoyer par e-mail ; seule son empreinte est enregistrée. */
    String issue(UUID userId, TokenPurpose purpose, Instant now) {
        cancelPending(userId, purpose, now);
        OpaqueToken token = OpaqueToken.generate(random);
        verificationTokens.save(VerificationToken.issue(userId, purpose, token.hash(), now));
        return token.value();
    }

    /** Consomme un jeton valide ; lève « lien invalide » s'il est inconnu, expiré, déjà utilisé ou d'un autre usage. */
    VerificationToken consume(String rawToken, TokenPurpose purpose, Instant now) {
        VerificationToken token = verificationTokens
                .findByTokenHash(OpaqueToken.hashOf(rawToken))
                .filter(candidate -> candidate.isUsableFor(purpose, now))
                .orElseThrow(IdentityErrors::invalidToken);
        token.markUsed(now);
        return token;
    }

    void cancelPending(UUID userId, TokenPurpose purpose, Instant now) {
        verificationTokens.findByUserId(userId).stream()
                .filter(token -> token.isUsableFor(purpose, now))
                .forEach(token -> token.markUsed(now));
    }

    void cancelAll(UUID userId, Instant now) {
        verificationTokens.findByUserId(userId).forEach(token -> token.markUsed(now));
    }
}

package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** Émission des jetons d'accès JWT ES256 et publication de la clé publique (ADR-005 §1). */
public interface AccessTokenIssuer {

    /**
     * @param sessionId la session (famille de jetons de rafraîchissement) qui reçoit ce jeton,
     *     écrite dans la revendication {@code sid} : le profil reconnaît la session de ce navigateur
     *     (EXT-102)
     */
    IssuedAccessToken issue(
            UUID userId, Set<String> roles, Set<String> permissions, AccountType accountType, UUID sessionId);

    /** Un jeton hors de toute session (clients de démonstration qui jouent seuls) : sans {@code sid}. */
    default IssuedAccessToken issue(UUID userId, Set<String> roles, Set<String> permissions, AccountType accountType) {
        return issue(userId, roles, permissions, accountType, null);
    }

    /** Clé publique au format JWKS, lue par le gateway et les services Python. */
    Map<String, Object> publicJwks();

    record IssuedAccessToken(String value, Instant expiresAt) {

        @Override
        public String toString() {
            return "IssuedAccessToken[masqué, expire " + expiresAt + "]";
        }
    }
}

package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/** Émission des jetons d'accès JWT ES256 et publication de la clé publique (ADR-005 §1). */
public interface AccessTokenIssuer {

    IssuedAccessToken issue(UUID userId, Set<String> roles, Set<String> permissions, AccountType accountType);

    /** Clé publique au format JWKS, lue par le gateway et les services Python. */
    Map<String, Object> publicJwks();

    record IssuedAccessToken(String value, Instant expiresAt) {

        @Override
        public String toString() {
            return "IssuedAccessToken[masqué, expire " + expiresAt + "]";
        }
    }
}

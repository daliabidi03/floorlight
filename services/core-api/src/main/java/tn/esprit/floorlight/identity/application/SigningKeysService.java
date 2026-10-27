package tn.esprit.floorlight.identity.application;

import java.util.Map;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.identity.domain.AccessTokenIssuer;

/** Publication de la clé publique des jetons d'accès (JWKS, ADR-005 §1). */
@Service
public class SigningKeysService {

    private final AccessTokenIssuer accessTokenIssuer;

    SigningKeysService(AccessTokenIssuer accessTokenIssuer) {
        this.accessTokenIssuer = accessTokenIssuer;
    }

    public Map<String, Object> publicJwks() {
        return accessTokenIssuer.publicJwks();
    }
}

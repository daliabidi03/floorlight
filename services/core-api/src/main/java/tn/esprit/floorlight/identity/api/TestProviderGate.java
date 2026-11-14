package tn.esprit.floorlight.identity.api;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Le fournisseur de test n'est jamais montré au public (EXT-94, ADR-070) : seuls les parcours de
 * test, qui connaissent la clé ({@code OIDC_TEST_CLIENT_SECRET}, dans {@code .env}), le voient et
 * peuvent l'utiliser, en envoyant cet en-tête. Sans clé configurée, personne. L'en-tête n'est pas
 * décrit dans le contrat OpenAPI : il n'appartient pas à l'interface publique.
 */
@Component
class TestProviderGate {

    static final String HEADER = "X-Floorlight-Test-Provider";

    private final byte[] key;

    TestProviderGate(@Value("${floorlight.oidc.test-access-key:}") String key) {
        this.key = key.getBytes(StandardCharsets.UTF_8);
    }

    /** Vrai seulement si la clé est configurée et que l'en-tête la donne, comparée à temps constant. */
    boolean allows(String header) {
        return key.length > 0 && header != null && MessageDigest.isEqual(key, header.getBytes(StandardCharsets.UTF_8));
    }
}

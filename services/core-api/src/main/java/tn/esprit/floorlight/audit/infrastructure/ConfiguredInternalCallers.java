package tn.esprit.floorlight.audit.infrastructure;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.audit.domain.InternalCallers;

/** Jeton de service lu dans la configuration ({@code INTERNAL_API_TOKEN}) ; vide : personne n'entre. */
@Component
class ConfiguredInternalCallers implements InternalCallers {

    private final byte[] expectedToken;

    ConfiguredInternalCallers(@Value("${floorlight.security.internal-api-token:}") String internalApiToken) {
        this.expectedToken = internalApiToken.getBytes(StandardCharsets.UTF_8);
    }

    @Override
    public boolean isTrusted(String presentedToken) {
        if (expectedToken.length == 0 || presentedToken == null) {
            return false;
        }
        // Temps constant : la durée de la comparaison ne révèle rien du jeton attendu
        return MessageDigest.isEqual(expectedToken, presentedToken.getBytes(StandardCharsets.UTF_8));
    }
}

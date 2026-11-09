package tn.esprit.floorlight.identity.domain;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;

/**
 * PKCE (RFC 7636) : le serveur garde le vérificateur, le fournisseur ne voit que son empreinte
 * {@code S256} ; un code volé en chemin ne s'échange pas sans le vérificateur.
 */
public final class Pkce {

    private Pkce() {}

    /** BASE64URL(SHA-256(vérificateur)), sans remplissage. */
    public static String challengeOf(String verifier) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 indisponible", exception);
        }
    }
}

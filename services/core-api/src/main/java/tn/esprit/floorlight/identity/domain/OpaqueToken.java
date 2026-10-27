package tn.esprit.floorlight.identity.domain;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

/**
 * Jeton opaque aléatoire (rafraîchissement, lien d'e-mail, défi 2FA). Seule son empreinte SHA-256
 * est enregistrée : une fuite de la base ne donne aucun jeton utilisable (ADR-005 §1).
 *
 * @param value valeur remise au navigateur ou envoyée par e-mail, jamais enregistrée
 * @param hash empreinte SHA-256 en hexadécimal, enregistrée en base
 */
public record OpaqueToken(String value, String hash) {

    /** 256 bits d'aléa : impossible à deviner. */
    public static final int TOKEN_BYTES = 32;

    public static OpaqueToken generate(SecureRandom random) {
        byte[] bytes = new byte[TOKEN_BYTES];
        random.nextBytes(bytes);
        String value = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        return new OpaqueToken(value, hashOf(value));
    }

    public static String hashOf(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 indisponible", exception);
        }
    }

    @Override
    public String toString() {
        return "OpaqueToken[masqué]";
    }
}

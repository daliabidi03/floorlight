package tn.esprit.floorlight.identity.domain;

import java.net.URLEncoder;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.OptionalLong;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * Codes à usage unique basés sur le temps, RFC 6238 (TOTP), compatibles avec Google Authenticator,
 * Microsoft Authenticator, FreeOTP… (SEC-01, ADR-005 §2).
 *
 * <p>Principe : le serveur et le téléphone partagent un secret. Toutes les 30 secondes, chacun calcule
 * {@code HMAC-SHA1(secret, numéro du pas de temps)} et en extrait un nombre à 6 chiffres (RFC 4226
 * §5.3). Les deux codes sont identiques si les horloges sont à peu près synchronisées.
 */
public final class Totp {

    public static final int TIME_STEP_SECONDS = 30;
    public static final int CODE_DIGITS = 6;
    /** Tolérance : le code du pas précédent et celui du pas suivant sont aussi acceptés (décalage d'horloge). */
    public static final int ALLOWED_DRIFT_STEPS = 1;
    /** 160 bits, la taille recommandée par la RFC 4226 pour HMAC-SHA1. */
    public static final int SECRET_LENGTH_BYTES = 20;

    private static final String HMAC_ALGORITHM = "HmacSHA1";
    private static final int[] POWERS_OF_TEN = {1, 10, 100, 1_000, 10_000, 100_000, 1_000_000, 10_000_000, 100_000_000};
    private static final int LOW_NIBBLE_MASK = 0x0f;
    private static final int SIGN_BIT_MASK = 0x7f;
    private static final int BYTE_MASK = 0xff;

    private Totp() {}

    public static byte[] newSecret(SecureRandom random) {
        byte[] secret = new byte[SECRET_LENGTH_BYTES];
        random.nextBytes(secret);
        return secret;
    }

    /** Numéro du pas de 30 secondes qui contient cet instant (temps Unix / 30). */
    public static long timeStepAt(Instant instant) {
        return Math.floorDiv(instant.getEpochSecond(), TIME_STEP_SECONDS);
    }

    /** Code du pas de temps donné, sur {@code digits} chiffres (zéros à gauche conservés). */
    public static String codeAt(byte[] secret, long timeStep, int digits) {
        byte[] hash = hmacSha1(
                secret, ByteBuffer.allocate(Long.BYTES).putLong(timeStep).array());
        // Troncature dynamique (RFC 4226 §5.3) : 4 octets lus à une position donnée par le dernier octet
        int offset = hash[hash.length - 1] & LOW_NIBBLE_MASK;
        int binary = ((hash[offset] & SIGN_BIT_MASK) << 24)
                | ((hash[offset + 1] & BYTE_MASK) << 16)
                | ((hash[offset + 2] & BYTE_MASK) << 8)
                | (hash[offset + 3] & BYTE_MASK);
        int code = binary % POWERS_OF_TEN[digits];
        return String.format("%0" + digits + "d", code);
    }

    /**
     * Pas de temps auquel correspond le code saisi, en tolérant ±{@value #ALLOWED_DRIFT_STEPS} pas ;
     * vide si le code est faux. La comparaison se fait en temps constant.
     */
    public static OptionalLong matchingTimeStep(byte[] secret, String code, Instant now) {
        if (code == null || !code.matches("\\d{" + CODE_DIGITS + "}")) {
            return OptionalLong.empty();
        }
        long current = timeStepAt(now);
        for (long step = current - ALLOWED_DRIFT_STEPS; step <= current + ALLOWED_DRIFT_STEPS; step++) {
            byte[] expected = codeAt(secret, step, CODE_DIGITS).getBytes(StandardCharsets.US_ASCII);
            if (MessageDigest.isEqual(expected, code.getBytes(StandardCharsets.US_ASCII))) {
                return OptionalLong.of(step);
            }
        }
        return OptionalLong.empty();
    }

    /**
     * Adresse {@code otpauth://} affichée en QR code : l'application d'authentification l'ajoute en un
     * scan (format « Key Uri Format » de Google Authenticator).
     */
    public static String provisioningUri(String issuer, String accountLabel, String base32Secret) {
        String label = encode(issuer) + ":" + encode(accountLabel);
        return "otpauth://totp/" + label + "?secret=" + base32Secret.replace("=", "") + "&issuer=" + encode(issuer)
                + "&algorithm=SHA1&digits=" + CODE_DIGITS + "&period=" + TIME_STEP_SECONDS;
    }

    private static String encode(String text) {
        return URLEncoder.encode(text, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private static byte[] hmacSha1(byte[] key, byte[] message) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(key, HMAC_ALGORITHM));
            return mac.doFinal(message);
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("HMAC-SHA1 indisponible", exception);
        }
    }
}

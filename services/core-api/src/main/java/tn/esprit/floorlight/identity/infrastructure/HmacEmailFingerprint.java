package tn.esprit.floorlight.identity.infrastructure;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.Base64;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.identity.domain.EmailFingerprint;

/**
 * Empreinte HMAC-SHA256 des e-mails (ADR-005 §3) : permet de retrouver un compte par son e-mail sans
 * le déchiffrer. Avec une clé secrète, l'empreinte ne peut pas être recalculée à partir d'une liste
 * d'e-mails par quelqu'un qui aurait copié la base.
 */
@Component
class HmacEmailFingerprint implements EmailFingerprint {

    private static final String ALGORITHM = "HmacSHA256";
    private static final int MIN_KEY_LENGTH_BYTES = 32;

    private final SecretKeySpec key;

    HmacEmailFingerprint(SecurityKeysProperties properties) {
        byte[] keyBytes = Base64.getDecoder().decode(properties.emailLookupKey());
        if (keyBytes.length < MIN_KEY_LENGTH_BYTES) {
            throw new IllegalStateException("EMAIL_LOOKUP_KEY doit contenir au moins 32 octets encodés en Base64");
        }
        this.key = new SecretKeySpec(keyBytes, ALGORITHM);
    }

    @Override
    public String of(String normalizedEmail) {
        try {
            Mac mac = Mac.getInstance(ALGORITHM);
            mac.init(key);
            return HexFormat.of().formatHex(mac.doFinal(normalizedEmail.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("HMAC-SHA256 indisponible", exception);
        }
    }
}

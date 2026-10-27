package tn.esprit.floorlight.shared.infrastructure.security;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;

/**
 * Chiffrement des champs sensibles en AES-256-GCM (SEC-03, ADR-005 §3). GCM chiffre et authentifie :
 * une donnée modifiée en base, ou lue avec une autre clé, est refusée au lieu d'être mal déchiffrée.
 *
 * <p>Format stocké : 1 octet de version de clé, 12 octets d'IV aléatoire, puis le texte chiffré suivi
 * de son étiquette d'authentification de 16 octets. Un IV neuf à chaque chiffrement : deux e-mails
 * identiques donnent deux valeurs différentes en base.
 */
@Component
public class AesGcmFieldCipher {

    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int KEY_LENGTH_BYTES = 32;
    private static final int IV_LENGTH_BYTES = 12;
    private static final int TAG_LENGTH_BITS = 128;
    /** Permettra de changer de clé plus tard sans perdre les données chiffrées avec l'ancienne. */
    private static final byte KEY_VERSION = 1;

    private final SecretKey key;
    private final SecureRandom random = new SecureRandom();

    public AesGcmFieldCipher(FieldEncryptionProperties properties) {
        byte[] keyBytes = Base64.getDecoder().decode(properties.fieldEncryptionKey());
        if (keyBytes.length != KEY_LENGTH_BYTES) {
            throw new IllegalStateException("FIELD_ENCRYPTION_KEY doit contenir 32 octets encodés en Base64");
        }
        this.key = new SecretKeySpec(keyBytes, "AES");
    }

    public byte[] encrypt(String plaintext) {
        byte[] iv = new byte[IV_LENGTH_BYTES];
        random.nextBytes(iv);
        try {
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_LENGTH_BITS, iv));
            cipher.updateAAD(new byte[] {KEY_VERSION});
            byte[] ciphertext = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
            return ByteBuffer.allocate(1 + IV_LENGTH_BYTES + ciphertext.length)
                    .put(KEY_VERSION)
                    .put(iv)
                    .put(ciphertext)
                    .array();
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("Chiffrement AES-GCM impossible", exception);
        }
    }

    public String decrypt(byte[] stored) {
        ByteBuffer buffer = ByteBuffer.wrap(stored);
        byte version = buffer.get();
        if (version != KEY_VERSION) {
            throw new IllegalStateException("Version de clé de chiffrement inconnue : " + version);
        }
        byte[] iv = new byte[IV_LENGTH_BYTES];
        buffer.get(iv);
        byte[] ciphertext = new byte[buffer.remaining()];
        buffer.get(ciphertext);
        try {
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_LENGTH_BITS, iv));
            cipher.updateAAD(new byte[] {version});
            return new String(cipher.doFinal(ciphertext), StandardCharsets.UTF_8);
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("Donnée chiffrée altérée ou clé de chiffrement incorrecte", exception);
        }
    }
}

package tn.esprit.floorlight.shared.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Base64;
import org.junit.jupiter.api.Test;

/** Chiffrement AES-256-GCM des champs sensibles (SEC-03). */
class AesGcmFieldCipherTest {

    private static AesGcmFieldCipher cipherWithKeyByte(int value) {
        byte[] key = new byte[32];
        Arrays.fill(key, (byte) value);
        return new AesGcmFieldCipher(
                new FieldEncryptionProperties(Base64.getEncoder().encodeToString(key)));
    }

    private final AesGcmFieldCipher cipher = cipherWithKeyByte(7);

    @Test
    void decryptsWhatItEncrypted() {
        assertThat(cipher.decrypt(cipher.encrypt("yasmine@floorlight.test"))).isEqualTo("yasmine@floorlight.test");
        assertThat(cipher.decrypt(cipher.encrypt("é€✓"))).isEqualTo("é€✓");
    }

    @Test
    void theStoredValueRevealsNothingAndChangesEveryTime() {
        byte[] first = cipher.encrypt("yasmine@floorlight.test");
        byte[] second = cipher.encrypt("yasmine@floorlight.test");

        assertThat(new String(first, StandardCharsets.ISO_8859_1)).doesNotContain("yasmine");
        assertThat(first).isNotEqualTo(second);
        // 1 octet de version + 12 d'IV + 23 de texte + 16 d'étiquette
        assertThat(first).hasSize(1 + 12 + 23 + 16);
    }

    @Test
    void refusesAModifiedValue() {
        byte[] stored = cipher.encrypt("yasmine@floorlight.test");
        stored[stored.length - 1] ^= 1;

        assertThatThrownBy(() -> cipher.decrypt(stored))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("altérée");
    }

    @Test
    void refusesToDecryptWithAnotherKey() {
        byte[] stored = cipher.encrypt("yasmine@floorlight.test");

        assertThatThrownBy(() -> cipherWithKeyByte(8).decrypt(stored)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void refusesAKeyThatIsNot256Bits() {
        String shortKey = Base64.getEncoder().encodeToString(new byte[16]);

        assertThatThrownBy(() -> new AesGcmFieldCipher(new FieldEncryptionProperties(shortKey)))
                .isInstanceOf(IllegalStateException.class);
    }
}

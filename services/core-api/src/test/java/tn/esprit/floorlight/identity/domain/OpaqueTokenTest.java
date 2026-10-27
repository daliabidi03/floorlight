package tn.esprit.floorlight.identity.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.security.SecureRandom;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;

class OpaqueTokenTest {

    @Test
    void hashIsTheSha256OfTheValueInHexadecimal() {
        // Vecteur de la FIPS 180-2 : SHA-256("abc")
        assertThat(OpaqueToken.hashOf("abc"))
                .isEqualTo("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    }

    @Test
    void generatedTokensCarry256BitsAndAreNeverRepeated() {
        SecureRandom random = new SecureRandom();
        Set<String> values = new HashSet<>();
        for (int index = 0; index < 1_000; index++) {
            OpaqueToken token = OpaqueToken.generate(random);
            // 32 octets en Base64 URL sans remplissage = 43 caractères
            assertThat(token.value()).hasSize(43).matches("[A-Za-z0-9_-]+");
            assertThat(token.hash()).isEqualTo(OpaqueToken.hashOf(token.value()));
            values.add(token.value());
        }
        assertThat(values).hasSize(1_000);
    }

    @Test
    void neverPrintsItsValue() {
        OpaqueToken token = OpaqueToken.generate(new SecureRandom());

        assertThat(token.toString()).doesNotContain(token.value()).doesNotContain(token.hash());
    }
}

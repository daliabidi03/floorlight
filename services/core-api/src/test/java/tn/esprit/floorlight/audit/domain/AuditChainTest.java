package tn.esprit.floorlight.audit.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Scellement HMAC-SHA256 d'une ligne, vérifié sur un exemple calculé indépendamment (Python hmac). */
class AuditChainTest {

    /** Clé de test : les octets 0, 1, 2… 31. */
    private static final byte[] KEY = new byte[32];

    static {
        for (int index = 0; index < KEY.length; index++) {
            KEY[index] = (byte) index;
        }
    }

    private final AuditChain chain = new AuditChain(KEY);

    static AuditEntry rolesChanged() {
        return new AuditEntry(
                null,
                Instant.parse("2026-10-27T10:15:30.123456Z"),
                UUID.fromString("11111111-2222-3333-4444-555555555555"),
                "ADMIN",
                "ROLES_CHANGED",
                "USER",
                "66666666-7777-8888-9999-000000000000",
                Map.of("before", "ADMIN", "after", "TRADER"),
                "trace-1",
                null,
                null);
    }

    @Test
    void canonicalContentEncodesEachFieldWithItsLengthAndSortsTheDetails() {
        AuditEntry entry = rolesChanged().withChain(AuditChain.GENESIS_HASH, null);

        assertThat(AuditChain.canonicalContent(entry))
                .isEqualTo("27:2026-10-27T10:15:30.123456Z;36:11111111-2222-3333-4444-555555555555;5:ADMIN;"
                        + "13:ROLES_CHANGED;4:USER;36:66666666-7777-8888-9999-000000000000;1:2;5:after;6:TRADER;"
                        + "6:before;5:ADMIN;7:trace-1;64:" + AuditChain.GENESIS_HASH + ";");
    }

    @Test
    void hashIsTheHmacSha256OfTheCanonicalContent() {
        AuditEntry sealed = chain.seal(rolesChanged(), AuditChain.GENESIS_HASH);

        // Valeur calculée avec : hmac.new(bytes(range(32)), contenu, hashlib.sha256).hexdigest()
        assertThat(sealed.hash()).isEqualTo("858c49d2c0e62cef782c37c804ce7be8785cee4659fdc28fd0e824c6114cc9ac");
        assertThat(sealed.previousHash()).isEqualTo(AuditChain.GENESIS_HASH);
    }

    @Test
    void anyChangeOfContentOrOfThePreviousHashChangesTheHash() {
        String original = chain.seal(rolesChanged(), AuditChain.GENESIS_HASH).hash();
        AuditEntry otherDetails = new AuditEntry(
                null,
                Instant.parse("2026-10-27T10:15:30.123456Z"),
                UUID.fromString("11111111-2222-3333-4444-555555555555"),
                "ADMIN",
                "ROLES_CHANGED",
                "USER",
                "66666666-7777-8888-9999-000000000000",
                Map.of("before", "ADMIN", "after", "ADMIN"),
                "trace-1",
                null,
                null);

        assertThat(chain.seal(otherDetails, AuditChain.GENESIS_HASH).hash()).isNotEqualTo(original);
        assertThat(chain.seal(rolesChanged(), "1".repeat(64)).hash()).isNotEqualTo(original);
    }

    @Test
    void withAnotherKeyTheHashCannotBeReproduced() {
        byte[] otherKey = KEY.clone();
        otherKey[0] = 42;

        assertThat(new AuditChain(otherKey)
                        .seal(rolesChanged(), AuditChain.GENESIS_HASH)
                        .hash())
                .isNotEqualTo(
                        chain.seal(rolesChanged(), AuditChain.GENESIS_HASH).hash());
    }

    @Test
    void fieldsCannotBeShiftedFromOneToTheNext() {
        AuditEntry first = new AuditEntry(null, Instant.EPOCH, null, "ab", "c", null, null, Map.of(), null, null, null);
        AuditEntry second =
                new AuditEntry(null, Instant.EPOCH, null, "a", "bc", null, null, Map.of(), null, null, null);

        assertThat(chain.hashOf(first.withChain(AuditChain.GENESIS_HASH, null)))
                .isNotEqualTo(chain.hashOf(second.withChain(AuditChain.GENESIS_HASH, null)));
    }

    @Test
    void refusesAShortKey() {
        assertThatThrownBy(() -> new AuditChain(new byte[16])).isInstanceOf(IllegalArgumentException.class);
    }
}

package tn.esprit.floorlight.identity.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.shared.SensitiveText;

/** Rotation et fenêtre de grâce d'un jeton de rafraîchissement (ADR-005 §1). */
class RefreshTokenTest {

    private static final Duration LIFETIME = Duration.ofDays(7);
    private static final Duration GRACE_PERIOD = Duration.ofSeconds(10);
    private static final Instant ROTATED_AT = Instant.parse("2026-10-28T09:00:00Z");
    private static final IssuedTokenPair ISSUED_PAIR = new IssuedTokenPair(
            new SensitiveText("jeton-d-acces"),
            ROTATED_AT.plus(Duration.ofMinutes(15)),
            new SensitiveText("jeton-de-rafraichissement"));

    private static RefreshToken rotatedToken() {
        RefreshToken token = RefreshToken.startFamily(
                UUID.randomUUID(), "empreinte-1", ROTATED_AT.minus(Duration.ofMinutes(15)), LIFETIME);
        token.rotate("empreinte-2", ISSUED_PAIR, ROTATED_AT, LIFETIME);
        return token;
    }

    @Test
    void rotatingRevokesTheTokenAndStartsItsSuccessorInTheSameFamily() {
        RefreshToken presented = RefreshToken.startFamily(UUID.randomUUID(), "empreinte-1", ROTATED_AT, LIFETIME);

        RefreshToken successor = presented.rotate("empreinte-2", ISSUED_PAIR, ROTATED_AT, LIFETIME);

        assertThat(presented.isRevoked()).isTrue();
        assertThat(successor.isRevoked()).isFalse();
        assertThat(successor.familyId()).isEqualTo(presented.familyId());
        assertThat(presented.successorId()).contains(successor.id());
        assertThat(successor.expiresAt()).isEqualTo(ROTATED_AT.plus(LIFETIME));
    }

    @Test
    void presentedAgainWithinTheGracePeriodItGivesBackTheSamePair() {
        RefreshToken presented = rotatedToken();

        // 9,999 s après la rotation : encore dans la fenêtre
        assertThat(presented.pairIssuedWithin(GRACE_PERIOD, ROTATED_AT.plusMillis(9_999)))
                .contains(ISSUED_PAIR);
        assertThat(presented.pairIssuedWithin(GRACE_PERIOD, ROTATED_AT)).contains(ISSUED_PAIR);
    }

    @Test
    void fromTheEndOfTheGracePeriodItIsAReuse() {
        RefreshToken presented = rotatedToken();

        // Exactement 10 s après la rotation : la fenêtre est fermée
        assertThat(presented.pairIssuedWithin(GRACE_PERIOD, ROTATED_AT.plus(GRACE_PERIOD)))
                .isEmpty();
        assertThat(presented.pairIssuedWithin(GRACE_PERIOD, ROTATED_AT.plusSeconds(60)))
                .isEmpty();
    }

    @Test
    void aTokenRevokedWithoutRotationHasNoGracePeriod() {
        // Déconnexion, mot de passe changé, compte désactivé : aucun successeur, aucune paire
        RefreshToken token = RefreshToken.startFamily(UUID.randomUUID(), "empreinte-1", ROTATED_AT, LIFETIME);
        token.revoke(ROTATED_AT);

        assertThat(token.successorId()).isEmpty();
        assertThat(token.pairIssuedWithin(GRACE_PERIOD, ROTATED_AT.plusMillis(1)))
                .isEmpty();
    }

    @Test
    void aForgottenPairIsNeverHandedOutAgain() {
        RefreshToken presented = rotatedToken();

        presented.forgetIssuedPair();

        assertThat(presented.pairIssuedWithin(GRACE_PERIOD, ROTATED_AT.plusMillis(1)))
                .isEmpty();
        assertThat(presented.successorId()).isPresent();
    }

    @Test
    void theIssuedPairNeverPrintsItsTokens() {
        assertThat(ISSUED_PAIR.toString()).doesNotContain("jeton-d-acces").doesNotContain("jeton-de-rafraichissement");
    }
}

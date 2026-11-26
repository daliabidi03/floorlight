package tn.esprit.floorlight.identity.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.SensitiveText;

/** Règles du compte : verrouillage, cycle de vie, rôles réservés, 2FA, suppression des données. */
class UserAccountTest {

    private static final Instant NOW = Instant.parse("2026-10-27T09:00:00Z");
    private static final LockoutPolicy POLICY = new LockoutPolicy(5, Duration.ofMinutes(15));
    private static final EmailFingerprint FINGERPRINT = email -> "empreinte-" + email;

    private static UserAccount client() {
        return UserAccount.registerClient(
                UUID.randomUUID(), EmailIdentity.of(" Sami@Floorlight.TEST ", FINGERPRINT), "Sami", "hash", NOW);
    }

    private static UserAccount activeCollaborator(Role role) {
        return UserAccount.createVerified(
                UUID.randomUUID(),
                EmailIdentity.of("collaborateur@floorlight.test", FINGERPRINT),
                "Collaborateur",
                AccountType.COLLABORATOR,
                Set.of(role),
                "hash",
                NOW);
    }

    @Test
    void aDemonstrationAccountOnAReservedTestDomainIsATestAccountLikeARegisteredOne() {
        // EXT-242 : « Trader (démo) »… (task seed) passaient pour des clients réels dans les
        // statistiques, faute de cette marque posée à l'inscription
        UserAccount story = UserAccount.createVerified(
                UUID.randomUUID(),
                EmailIdentity.of("trader@floorlight.test", FINGERPRINT),
                "Trader (démo)",
                AccountType.CLIENT,
                Set.of(Role.TRADER),
                "hash",
                NOW);

        assertThat(story.isTestAccount()).isTrue();
        assertThat(client().isTestAccount()).isTrue();
        // Un client synthétique reste dans sa population de démonstration, jamais aussi « essai »
        UserAccount synthetic = UserAccount.createDemoClient(
                UUID.randomUUID(),
                EmailIdentity.of("demo-c1-001@clients.floorlight.test", FINGERPRINT),
                "Démo Prudent 001",
                "hash",
                1,
                NOW);
        assertThat(synthetic.isDemo()).isTrue();
        assertThat(synthetic.isTestAccount()).isFalse();
    }

    @Test
    void aRegisteredClientIsATraderWhoseEmailIsNormalizedAndPending() {
        UserAccount user = client();

        assertThat(user.accountType()).isEqualTo(AccountType.CLIENT);
        assertThat(user.roles()).containsExactly(Role.TRADER);
        assertThat(user.status()).isEqualTo(AccountStatus.PENDING_VERIFICATION);
        assertThat(user.email()).hasValue("sami@floorlight.test");
        assertThat(user.emailLookup()).isEqualTo("empreinte-sami@floorlight.test");
    }

    @Test
    void theFifthConsecutiveFailureLocksTheAccountForFifteenMinutes() {
        UserAccount user = client();

        for (int attempt = 1; attempt <= 4; attempt++) {
            assertThat(user.registerFailedLogin(NOW, POLICY)).isFalse();
        }
        assertThat(user.isLocked(NOW)).isFalse();
        assertThat(user.registerFailedLogin(NOW, POLICY)).isTrue();

        assertThat(user.isLocked(NOW)).isTrue();
        assertThat(user.isLocked(NOW.plus(Duration.ofMinutes(14)))).isTrue();
        assertThat(user.isLocked(NOW.plus(Duration.ofMinutes(15)))).isFalse();
    }

    @Test
    void aSuccessfulLoginResetsTheFailureCounter() {
        UserAccount user = client();
        for (int attempt = 1; attempt <= 4; attempt++) {
            user.registerFailedLogin(NOW, POLICY);
        }

        user.registerSuccessfulLogin(NOW);

        assertThat(user.failedLoginCount()).isZero();
        assertThat(user.registerFailedLogin(NOW, POLICY)).isFalse();
        assertThat(user.lastLoginAt()).hasValue(NOW);
    }

    @Test
    void anEmailCanOnlyBeVerifiedOnce() {
        UserAccount user = client();
        user.verifyEmail(NOW);

        assertThat(user.status()).isEqualTo(AccountStatus.ACTIVE);
        assertThatThrownBy(() -> user.verifyEmail(NOW))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("plus valide");
    }

    @Test
    void adminAndInstructorRolesAreReservedForCollaborators() {
        UserAccount user = client();

        assertThatThrownBy(() -> user.replaceRoles(Set.of(Role.ADMIN), UUID.randomUUID(), NOW))
                .isInstanceOf(BusinessException.class)
                .extracting(exception -> ((BusinessException) exception).code())
                .isEqualTo("ROLE_RESERVED_FOR_COLLABORATORS");
        assertThatThrownBy(() -> user.replaceRoles(Set.of(Role.INSTRUCTOR), UUID.randomUUID(), NOW))
                .isInstanceOf(BusinessException.class);

        user.replaceRoles(Set.of(Role.TRADER, Role.ANALYST), UUID.randomUUID(), NOW);
        assertThat(user.roles()).containsExactlyInAnyOrder(Role.TRADER, Role.ANALYST);
    }

    @Test
    void anAdminCannotRemoveTheirOwnAdminRoleNorDisableThemselves() {
        UserAccount admin = activeCollaborator(Role.ADMIN);

        assertThatThrownBy(() -> admin.replaceRoles(Set.of(Role.TRADER), admin.id(), NOW))
                .extracting(exception -> ((BusinessException) exception).code())
                .isEqualTo("CANNOT_REMOVE_OWN_ADMIN_ROLE");
        assertThatThrownBy(() -> admin.changeStatus(AccountStatus.DISABLED, admin.id(), NOW))
                .extracting(exception -> ((BusinessException) exception).code())
                .isEqualTo("CANNOT_DISABLE_SELF");

        admin.replaceRoles(Set.of(Role.TRADER), UUID.randomUUID(), NOW);
        assertThat(admin.roles()).containsExactly(Role.TRADER);
    }

    @Test
    void anAccountAlwaysKeepsAtLeastOneRole() {
        assertThatThrownBy(() -> client().replaceRoles(Set.of(), UUID.randomUUID(), NOW))
                .extracting(exception -> ((BusinessException) exception).code())
                .isEqualTo("ROLES_REQUIRED");
    }

    @Test
    void aTotpCodeCannotBeReplayed() {
        UserAccount user = activeCollaborator(Role.TRADER);
        user.startTotpEnrollment(new SensitiveText("JBSWY3DPEHPK3PXP"), NOW);
        user.confirmTotpEnrollment(100, NOW);

        assertThat(user.isTotpEnabled()).isTrue();
        assertThat(user.acceptTotpTimeStep(100)).isFalse();
        assertThat(user.acceptTotpTimeStep(99)).isFalse();
        assertThat(user.acceptTotpTimeStep(101)).isTrue();
        assertThat(user.acceptTotpTimeStep(101)).isFalse();
    }

    @Test
    void deletionErasesEveryPersonalDataButKeepsTheIdentifier() {
        UserAccount user = activeCollaborator(Role.ADMIN);
        UUID id = user.id();
        user.startTotpEnrollment(new SensitiveText("JBSWY3DPEHPK3PXP"), NOW);
        user.confirmTotpEnrollment(1, NOW);

        user.anonymize(NOW);

        assertThat(user.id()).isEqualTo(id);
        assertThat(user.email()).isEmpty();
        assertThat(user.emailLookup()).isNull();
        assertThat(user.displayName()).isEqualTo(UserAccount.DELETED_DISPLAY_NAME);
        assertThat(user.passwordHash()).isEmpty();
        assertThat(user.totpSecret()).isEmpty();
        assertThat(user.isTotpEnabled()).isFalse();
        assertThat(user.roles()).isEmpty();
        assertThat(user.status()).isEqualTo(AccountStatus.DELETED);
    }

    @Test
    void aDisplayNameMustBeShortAndNotBlank() {
        UserAccount user = client();

        assertThatThrownBy(() -> user.rename("   ", NOW)).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> user.rename("x".repeat(41), NOW)).isInstanceOf(BusinessException.class);
        user.rename("  Sami B.  ", NOW);
        assertThat(user.displayName()).isEqualTo("Sami B.");
    }
}

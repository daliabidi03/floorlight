package tn.esprit.floorlight.identity.domain;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.shared.BusinessException;

/** La plateforme garde toujours un administrateur actif (EXT-27, ADR-044 D3). */
class AdministratorContinuityTest {

    private static final Instant NOW = Instant.parse("2026-11-07T09:00:00Z");
    private static final EmailFingerprint FINGERPRINT = email -> "empreinte-" + email;

    private static UserAccount collaborator(Role role) {
        return UserAccount.createVerified(
                UUID.randomUUID(),
                EmailIdentity.of(role.name().toLowerCase() + "@floorlight.test", FINGERPRINT),
                "Collaborateur",
                AccountType.COLLABORATOR,
                Set.of(role),
                "hash",
                NOW);
    }

    @Test
    void theLastActiveAdministratorCannotBeRemoved() {
        UserAccount admin = collaborator(Role.ADMIN);

        assertThatThrownBy(() -> AdministratorContinuity.requireAnotherActiveAdministrator(admin, 1))
                .isInstanceOf(BusinessException.class)
                .extracting(error -> ((BusinessException) error).code())
                .isEqualTo("LAST_ADMIN");
    }

    @Test
    void anAdministratorCanBeRemovedWhenAnotherOneRemainsActive() {
        UserAccount admin = collaborator(Role.ADMIN);

        assertThatCode(() -> AdministratorContinuity.requireAnotherActiveAdministrator(admin, 2))
                .doesNotThrowAnyException();
    }

    @Test
    void aNonAdministratorOrADisabledAdministratorIsNeverTheLastOne() {
        UserAccount instructor = collaborator(Role.INSTRUCTOR);
        UserAccount disabledAdmin = collaborator(Role.ADMIN);
        disabledAdmin.changeStatus(AccountStatus.DISABLED, UUID.randomUUID(), NOW);

        assertThatCode(() -> AdministratorContinuity.requireAnotherActiveAdministrator(instructor, 1))
                .doesNotThrowAnyException();
        assertThatCode(() -> AdministratorContinuity.requireAnotherActiveAdministrator(disabledAdmin, 1))
                .doesNotThrowAnyException();
    }
}

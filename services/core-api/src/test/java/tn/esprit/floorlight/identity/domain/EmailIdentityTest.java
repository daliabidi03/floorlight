package tn.esprit.floorlight.identity.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.shared.SensitiveText;

/** AUD-28 : les domaines réservés aux essais (RFC 2606, RFC 6761) désignent les comptes de parcours. */
class EmailIdentityTest {

    private static EmailIdentity of(String email) {
        return new EmailIdentity("empreinte", new SensitiveText(EmailIdentity.normalize(email)));
    }

    @Test
    void anAddressOfAReservedTestDomainIsAJourneyAccount() {
        assertThat(of("parcours-1@floorlight.test").isReservedForTests()).isTrue();
        assertThat(of("quelqu-un@exemple.example").isReservedForTests()).isTrue();
        assertThat(of("PERSONNE@Domaine.Invalid ").isReservedForTests()).isTrue();
    }

    @Test
    void anOrdinaryAddressIsNot() {
        assertThat(of("eleve@esprit.tn").isReservedForTests()).isFalse();
        assertThat(of("client@clients.example.com").isReservedForTests()).isFalse();
        assertThat(of("test@gmail.com").isReservedForTests()).isFalse();
    }
}

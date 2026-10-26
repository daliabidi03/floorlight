package tn.esprit.salledemarche.gateway.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class CorrelationIdsTest {

    @Test
    void keepsASafeIdentifier() {
        assertThat(CorrelationIds.resolve("abc-123-DEF")).isEqualTo("abc-123-DEF");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "avec espace", "ligne\nfalsifiée", "{\"json\":true}"})
    void replacesUnsafeIdentifiers(String unsafe) {
        assertThat(UUID.fromString(CorrelationIds.resolve(unsafe))).isNotNull();
    }

    @Test
    void refusesIdentifiersLongerThan64Characters() {
        String tooLong = "a".repeat(65);

        assertThat(CorrelationIds.resolve(tooLong)).isNotEqualTo(tooLong);
    }

    @Test
    void createsAnIdentifierWhenNoneIsReceived() {
        assertThat(UUID.fromString(CorrelationIds.resolve(null))).isNotNull();
    }
}

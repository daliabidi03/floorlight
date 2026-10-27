package tn.esprit.floorlight.gateway.ratelimit;

import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.assertj.core.api.Assertions.assertThatNoException;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class RateLimitPropertiesTest {

    @Test
    void acceptsTheProductionQuotas() {
        assertThatNoException().isThrownBy(() -> new RateLimitProperties.Quota(1, 60, 6));
        assertThatNoException().isThrownBy(() -> new RateLimitProperties.Quota(20, 40, 1));
    }

    @ParameterizedTest(name = "replenishRate={0}, burstCapacity={1}, requestedTokens={2}")
    @CsvSource({
        "0, 60, 6", // ne se recharge jamais
        "1, 60, 0", // requêtes gratuites : aucune limite
        "1, 5, 6" // une requête coûte plus que le seau ne peut contenir : tout est refusé
    })
    void refusesAQuotaThatWouldBlockEverythingOrNothing(int replenishRate, long burstCapacity, int requestedTokens) {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> new RateLimitProperties.Quota(replenishRate, burstCapacity, requestedTokens));
    }
}

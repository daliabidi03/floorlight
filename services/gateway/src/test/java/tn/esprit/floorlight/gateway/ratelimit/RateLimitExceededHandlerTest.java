package tn.esprit.floorlight.gateway.ratelimit;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.cloud.gateway.filter.ratelimit.RedisRateLimiter;
import org.springframework.http.HttpHeaders;

class RateLimitExceededHandlerTest {

    private static HttpHeaders rateLimitHeaders(String replenishRate, String requestedTokens) {
        HttpHeaders headers = new HttpHeaders();
        headers.set(RedisRateLimiter.REPLENISH_RATE_HEADER, replenishRate);
        headers.set(RedisRateLimiter.REQUESTED_TOKENS_HEADER, requestedTokens);
        return headers;
    }

    /** Exemples calculés à la main : jetons demandés ÷ jetons regagnés par seconde, arrondi au-dessus. */
    @ParameterizedTest(name = "{0} jeton(s)/s, {1} par requête : {2} s")
    @CsvSource({
        "1, 6, 6", // authentification : 6 jetons à regagner à 1 par seconde
        "20, 1, 1", // api : 1/20 s, arrondi à 1 s
        "4, 6, 2" // 6/4 = 1,5 s, arrondi à 2 s
    })
    void retryAfterIsTheTimeToEarnTheTokensOfOneRequest(String replenishRate, String requestedTokens, long expected) {
        assertThat(RateLimitExceededHandler.retryAfterSeconds(rateLimitHeaders(replenishRate, requestedTokens)))
                .isEqualTo(expected);
    }

    @Test
    void retryAfterIsOneSecondWhenTheLimiterGaveNoDetail() {
        assertThat(RateLimitExceededHandler.retryAfterSeconds(new HttpHeaders()))
                .isEqualTo(1);
    }
}

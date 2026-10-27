package tn.esprit.floorlight.identity.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** Codes TOTP comparés aux vecteurs officiels de la RFC 6238 (annexe B, HMAC-SHA1, 8 chiffres). */
class TotpTest {

    /** Secret de la RFC : les caractères ASCII « 12345678901234567890 ». */
    private static final byte[] RFC_SECRET = "12345678901234567890".getBytes(StandardCharsets.US_ASCII);

    @ParameterizedTest(name = "temps Unix {0} → {1}")
    @CsvSource({
        "59, 94287082",
        "1111111109, 07081804",
        "1111111111, 14050471",
        "1234567890, 89005924",
        "2000000000, 69279037",
        "20000000000, 65353130"
    })
    void matchesTheRfc6238TestVectors(long unixTime, String expectedCode) {
        long timeStep = Totp.timeStepAt(Instant.ofEpochSecond(unixTime));

        assertThat(Totp.codeAt(RFC_SECRET, timeStep, 8)).isEqualTo(expectedCode);
    }

    @Test
    void sixDigitCodesAreTheLastSixDigits() {
        // RFC 6238 : 94287082 sur 8 chiffres → 287082 sur 6 (modulo 10^6)
        assertThat(Totp.codeAt(RFC_SECRET, 1, 6)).isEqualTo("287082");
    }

    @Test
    void acceptsTheCurrentCodeAndOneStepOfClockDriftOnly() {
        Instant now = Instant.ofEpochSecond(1_111_111_111);
        long current = Totp.timeStepAt(now);

        assertThat(Totp.matchingTimeStep(RFC_SECRET, Totp.codeAt(RFC_SECRET, current, 6), now))
                .hasValue(current);
        assertThat(Totp.matchingTimeStep(RFC_SECRET, Totp.codeAt(RFC_SECRET, current - 1, 6), now))
                .hasValue(current - 1);
        assertThat(Totp.matchingTimeStep(RFC_SECRET, Totp.codeAt(RFC_SECRET, current + 1, 6), now))
                .hasValue(current + 1);
        assertThat(Totp.matchingTimeStep(RFC_SECRET, Totp.codeAt(RFC_SECRET, current - 2, 6), now))
                .isEmpty();
    }

    @Test
    void rejectsMalformedCodes() {
        Instant now = Instant.ofEpochSecond(59);

        assertThat(Totp.matchingTimeStep(RFC_SECRET, null, now)).isEmpty();
        assertThat(Totp.matchingTimeStep(RFC_SECRET, "28708", now)).isEmpty();
        assertThat(Totp.matchingTimeStep(RFC_SECRET, "28708a", now)).isEmpty();
        assertThat(Totp.matchingTimeStep(RFC_SECRET, "' OR 1=1", now)).isEmpty();
    }

    @Test
    void provisioningUriFollowsTheKeyUriFormat() {
        String uri = Totp.provisioningUri("Floorlight", "Trader démo", "JBSWY3DPEHPK3PXP");

        assertThat(uri)
                .isEqualTo("otpauth://totp/Floorlight:Trader%20d%C3%A9mo?secret=JBSWY3DPEHPK3PXP&issuer=Floorlight"
                        + "&algorithm=SHA1&digits=6&period=30");
    }
}

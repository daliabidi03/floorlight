package tn.esprit.floorlight.demo.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Les quatre cotations rejouées d'une séance journalière (ADR-017). */
class SessionTicksTest {

    /** Lundi 03/08/2026 à New York : 13:30 → 20:00 UTC. */
    private static ReplayedSession session(String open, String high, String low, String close) {
        return new ReplayedSession(
                "KO",
                LocalDate.of(2026, 8, 3),
                new BigDecimal(open),
                new BigDecimal(high),
                new BigDecimal(low),
                new BigDecimal(close),
                9_000,
                new BigDecimal("90.00"),
                Instant.parse("2026-08-03T13:30:00Z"),
                Instant.parse("2026-08-03T20:00:00Z"));
    }

    @Test
    void anUpDayTouchesItsLowBeforeItsHigh() {
        List<SessionTick> ticks = SessionTicks.of(session("90.10", "92.00", "89.50", "91.50"));

        assertThat(ticks)
                .extracting(SessionTick::price)
                .map(BigDecimal::toPlainString)
                .containsExactly("90.10", "89.50", "92.00", "91.50");
        // Ouverture une minute après la cloche, clôture une minute avant ; extrêmes au tiers et aux deux tiers
        assertThat(ticks)
                .extracting(SessionTick::at)
                .containsExactly(
                        Instant.parse("2026-08-03T13:31:00Z"),
                        Instant.parse("2026-08-03T15:40:00Z"),
                        Instant.parse("2026-08-03T17:50:00Z"),
                        Instant.parse("2026-08-03T19:59:00Z"));
    }

    @Test
    void aDownDayTouchesItsHighBeforeItsLow() {
        List<SessionTick> ticks = SessionTicks.of(session("91.50", "92.00", "89.50", "90.10"));

        assertThat(ticks)
                .extracting(SessionTick::price)
                .map(BigDecimal::toPlainString)
                .containsExactly("91.50", "92.00", "89.50", "90.10");
    }

    @Test
    void eachTickCarriesTheSessionSoFar() {
        List<SessionTick> ticks = SessionTicks.of(session("90.10", "92.00", "89.50", "91.50"));

        SessionTick firstExtreme = ticks.get(1);
        assertThat(firstExtreme.high()).isEqualByComparingTo("90.10");
        assertThat(firstExtreme.low()).isEqualByComparingTo("89.50");
        assertThat(firstExtreme.volume()).isEqualTo(3_000);
        SessionTick closing = ticks.getLast();
        assertThat(closing.high()).isEqualByComparingTo("92.00");
        assertThat(closing.low()).isEqualByComparingTo("89.50");
        assertThat(closing.volume()).isEqualTo(9_000);
        assertThat(ticks).allSatisfy(tick -> assertThat(tick.previousClose()).isEqualByComparingTo("90.00"));
    }
}

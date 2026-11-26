package tn.esprit.floorlight.portfolio.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

/** Courbes de performance gardées une minute, un seul calcul à la fois (AUD-21, EXT-241). */
class RecentResultsTest {

    private static final Duration ONE_MINUTE = Duration.ofMinutes(1);
    private static final Instant NOW = Instant.parse("2026-11-25T14:00:00Z");
    private static final int SIMULTANEOUS_REQUESTS = 8;
    private static final long PAUSE_MS = 100;

    private final MutableClock clock = new MutableClock(NOW);
    private final RecentResults<String, String> results = new RecentResults<>(ONE_MINUTE, clock);
    private final AtomicInteger calculations = new AtomicInteger();

    private String calculate() {
        return "courbe " + calculations.incrementAndGet();
    }

    @Test
    void theSameRequestWithinAMinuteIsAnsweredWithoutRecalculating() {
        assertThat(results.get("portefeuille A", this::calculate)).isEqualTo("courbe 1");
        clock.advance(Duration.ofSeconds(59));

        assertThat(results.get("portefeuille A", this::calculate)).isEqualTo("courbe 1");
        assertThat(calculations).hasValue(1);
    }

    @Test
    void afterAMinuteOrForAnotherRequestTheCalculationRunsAgain() {
        results.get("portefeuille A", this::calculate);

        assertThat(results.get("portefeuille B", this::calculate)).isEqualTo("courbe 2");
        clock.advance(ONE_MINUTE);
        assertThat(results.get("portefeuille A", this::calculate)).isEqualTo("courbe 3");
    }

    @Test
    void aFailureIsNeverKept() {
        assertThatThrownBy(() -> results.get("portefeuille A", () -> {
                    throw new IllegalStateException("market-engine ne répond pas");
                }))
                .isInstanceOf(IllegalStateException.class);

        assertThat(results.get("portefeuille A", this::calculate)).isEqualTo("courbe 1");
    }

    @Test
    void simultaneousRequestsShareOneCalculation() throws Exception {
        CountDownLatch arrived = new CountDownLatch(SIMULTANEOUS_REQUESTS);
        ExecutorService pool = Executors.newFixedThreadPool(SIMULTANEOUS_REQUESTS);
        List<Future<String>> answers = new ArrayList<>();
        try {
            for (int index = 0; index < SIMULTANEOUS_REQUESTS; index++) {
                answers.add(pool.submit(() -> {
                    arrived.countDown();
                    return results.get("portefeuille A", () -> {
                        // Le calcul ne finit qu'une fois toutes les demandes parties : un cache
                        // « lire puis calculer » les verrait toutes calculer en même temps
                        awaitQuietly(arrived);
                        pauseQuietly();
                        return calculate();
                    });
                }));
            }
            for (Future<String> answer : answers) {
                assertThat(answer.get(5, TimeUnit.SECONDS)).isEqualTo("courbe 1");
            }
        } finally {
            pool.shutdownNow();
        }
        assertThat(calculations).hasValue(1);
    }

    @Test
    void anErrorStillReleasesThoseWhoWait() {
        assertThatThrownBy(() -> results.get("portefeuille A", () -> {
                    throw new StackOverflowError("calcul trop profond");
                }))
                .isInstanceOf(StackOverflowError.class);

        assertThat(results.get("portefeuille A", this::calculate)).isEqualTo("courbe 1");
    }

    private static void pauseQuietly() {
        try {
            Thread.sleep(PAUSE_MS);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(interrupted);
        }
    }

    private static void awaitQuietly(CountDownLatch latch) {
        try {
            latch.await(5, TimeUnit.SECONDS);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(interrupted);
        }
    }

    /** Une horloge que le test avance. */
    private static final class MutableClock extends Clock {

        private Instant now;

        MutableClock(Instant now) {
            this.now = now;
        }

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public Instant instant() {
            return now;
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }
    }
}

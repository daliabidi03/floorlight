package tn.esprit.floorlight.admin.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import tn.esprit.floorlight.admin.domain.ClientPopulation;
import tn.esprit.floorlight.admin.domain.StatisticsReadings;

/**
 * Le rangement des jours clos (ADM-11, ADR-019, ADR-109 D22) : un jour terminé depuis le dernier
 * rafraîchissement est rangé à la vérification suivante, même si la nuit a été manquée (Mac en
 * veille, core-api arrêté) ; un refus de la base n'arrête pas core-api.
 */
class DailyStatisticsRefreshTest {

    private static final Instant START_OF_TODAY = Instant.parse("2026-11-28T00:00:00Z");
    private static final Clock MORNING = Clock.fixed(Instant.parse("2026-11-28T08:02:00Z"), ZoneOffset.UTC);

    @Test
    void aDayClosedSinceTheLastRefreshIsStoredAtTheNextCheckEvenAfterAMissedNight() {
        CountingReadings readings = new CountingReadings(START_OF_TODAY.minusSeconds(24 * 3600));

        new DailyStatisticsRefresh(readings, MORNING).refreshIfADayHasClosed();

        assertThat(readings.refreshes).isEqualTo(1);
    }

    @Test
    void nothingIsRefreshedWhileTheLimitIsAlreadyTheStartOfToday() {
        CountingReadings readings = new CountingReadings(START_OF_TODAY);

        new DailyStatisticsRefresh(readings, MORNING).refreshIfADayHasClosed();

        assertThat(readings.refreshes).isZero();
    }

    @Test
    void aRefusedRefreshIsLoggedWithoutStoppingTheApplication() {
        StatisticsReadings refusing = new CountingReadings(START_OF_TODAY.minusSeconds(24 * 3600)) {
            @Override
            public void refreshClosedDays() {
                throw new DataAccessResourceFailureException("permission denied to create temporary tables");
            }
        };

        assertThatCode(() -> new DailyStatisticsRefresh(refusing, MORNING).refreshClosedDays())
                .doesNotThrowAnyException();
        assertThatCode(() -> new DailyStatisticsRefresh(refusing, MORNING).refreshIfADayHasClosed())
                .doesNotThrowAnyException();
    }

    @Test
    void aRefusedReadingOfTheLimitIsLoggedWithoutStoppingTheApplication() {
        StatisticsReadings refusing = new CountingReadings(START_OF_TODAY) {
            @Override
            public Instant closedUntil() {
                throw new DataAccessResourceFailureException("connexion refusée");
            }
        };

        assertThatCode(() -> new DailyStatisticsRefresh(refusing, MORNING).refreshIfADayHasClosed())
                .doesNotThrowAnyException();
    }

    /** Une limite fixe et le nombre de rafraîchissements demandés. */
    private static class CountingReadings implements StatisticsReadings {

        private final Instant closedUntil;
        private int refreshes;

        CountingReadings(Instant closedUntil) {
            this.closedUntil = closedUntil;
        }

        @Override
        public Snapshot read(Instant from, Instant now, ClientPopulation population, int topInstrumentCount) {
            throw new UnsupportedOperationException("non lu par ce test");
        }

        @Override
        public void refreshClosedDays() {
            refreshes++;
        }

        @Override
        public Instant closedUntil() {
            return closedUntil;
        }
    }
}

package tn.esprit.floorlight.admin.application;

import static org.assertj.core.api.Assertions.assertThatCode;

import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import tn.esprit.floorlight.admin.domain.ClientPopulation;
import tn.esprit.floorlight.admin.domain.StatisticsReadings;

/** Un rafraîchissement refusé par la base n'arrête pas core-api (ADM-11, ADR-019). */
class DailyStatisticsRefreshTest {

    @Test
    void aRefusedRefreshIsLoggedWithoutStoppingTheApplication() {
        StatisticsReadings refusing = new StatisticsReadings() {
            @Override
            public Snapshot read(Instant from, Instant now, ClientPopulation population, int topInstrumentCount) {
                throw new UnsupportedOperationException("non lu par ce test");
            }

            @Override
            public void refreshClosedDays() {
                throw new DataAccessResourceFailureException("permission denied to create temporary tables");
            }
        };

        assertThatCode(() -> new DailyStatisticsRefresh(refusing).refreshClosedDays())
                .doesNotThrowAnyException();
    }
}

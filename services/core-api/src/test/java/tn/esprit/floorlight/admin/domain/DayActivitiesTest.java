package tn.esprit.floorlight.admin.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** Chaque journée de la période figure, celles sans activité comprises (ADM-11). */
class DayActivitiesTest {

    @Test
    void aQuietDayIsShownWithZeros() {
        LocalDate first = LocalDate.of(2026, 10, 28);
        LocalDate last = LocalDate.of(2026, 10, 30);

        List<DayActivity> days = DayActivities.of(
                first, last, Map.of(first, 12L, last, 3L), Map.of(first, new OrderDay(first, 20, 15, 1, 1, 1, 1, 1)));

        assertThat(days).extracting(DayActivity::day).containsExactly(first, first.plusDays(1), last);
        assertThat(days.get(0).activeClients()).isEqualTo(12);
        assertThat(days.get(0).ordersPlaced()).isEqualTo(20);
        assertThat(days.get(1)).isEqualTo(new DayActivity(first.plusDays(1), 0, 0, 0, 0, 0, 0, 0, 0));
        assertThat(days.get(2).activeClients()).isEqualTo(3);
        assertThat(days.get(2).ordersPlaced()).isZero();
    }
}

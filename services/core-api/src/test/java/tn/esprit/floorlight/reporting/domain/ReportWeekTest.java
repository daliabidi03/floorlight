package tn.esprit.floorlight.reporting.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

/** La semaine d'un rapport : la dernière entièrement passée, du lundi au dimanche, en UTC. */
class ReportWeekTest {

    @Test
    void onAWednesdayItIsTheWeekBefore() {
        ReportWeek week = ReportWeek.lastCompleteAt(Instant.parse("2026-11-04T12:00:00Z"));

        assertThat(week.firstDay()).isEqualTo(LocalDate.of(2026, 10, 26));
        assertThat(week.lastDay()).isEqualTo(LocalDate.of(2026, 11, 1));
    }

    @Test
    void onSundayTheWeekIsNotOverYet() {
        ReportWeek week = ReportWeek.lastCompleteAt(Instant.parse("2026-11-01T23:59:59Z"));

        assertThat(week.firstDay()).isEqualTo(LocalDate.of(2026, 10, 19));
    }

    @Test
    void itTurnsOnMondayAtMidnight() {
        ReportWeek week = ReportWeek.lastCompleteAt(Instant.parse("2026-11-02T00:00:00Z"));

        assertThat(week.firstDay()).isEqualTo(LocalDate.of(2026, 10, 26));
    }

    @Test
    void itsEndIsTheFollowingMondayExcluded() {
        ReportWeek week = ReportWeek.lastCompleteAt(Instant.parse("2026-11-04T12:00:00Z"));

        assertThat(week.start()).isEqualTo(Instant.parse("2026-10-26T00:00:00Z"));
        assertThat(week.end()).isEqualTo(Instant.parse("2026-11-02T00:00:00Z"));
    }
}

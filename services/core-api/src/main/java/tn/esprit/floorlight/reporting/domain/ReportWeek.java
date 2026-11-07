package tn.esprit.floorlight.reporting.domain;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.TemporalAdjusters;

/** Une semaine de rapport : du lundi au dimanche, en UTC. */
public record ReportWeek(LocalDate firstDay, LocalDate lastDay) {

    /** La dernière semaine entièrement passée à cet instant. */
    public static ReportWeek lastCompleteAt(Instant moment) {
        LocalDate today = moment.atZone(ZoneOffset.UTC).toLocalDate();
        LocalDate monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        return new ReportWeek(monday.minusWeeks(1), monday.minusDays(1));
    }

    public Instant start() {
        return firstDay.atStartOfDay(ZoneOffset.UTC).toInstant();
    }

    /** Le lundi suivant à minuit : exclu de la semaine. */
    public Instant end() {
        return lastDay.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
    }
}

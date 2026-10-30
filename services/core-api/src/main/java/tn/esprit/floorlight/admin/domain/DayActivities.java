package tn.esprit.floorlight.admin.domain;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Chaque journée de la période, celles sans activité comprises : la courbe n'a pas de trou. */
public final class DayActivities {

    private DayActivities() {}

    /**
     * @param activeClients clients actifs de chaque journée qui en a eu
     * @param orders ordres de chaque journée qui en a eu
     */
    public static List<DayActivity> of(
            LocalDate first, LocalDate last, Map<LocalDate, Long> activeClients, Map<LocalDate, OrderDay> orders) {
        List<DayActivity> days = new ArrayList<>();
        for (LocalDate day = first; !day.isAfter(last); day = day.plusDays(1)) {
            OrderDay ordered = orders.getOrDefault(day, new OrderDay(day, 0, 0, 0, 0, 0, 0, 0));
            days.add(new DayActivity(
                    day,
                    activeClients.getOrDefault(day, 0L),
                    ordered.placed(),
                    ordered.filled(),
                    ordered.partiallyFilled(),
                    ordered.pending(),
                    ordered.cancelled(),
                    ordered.rejected(),
                    ordered.expired()));
        }
        return days;
    }
}

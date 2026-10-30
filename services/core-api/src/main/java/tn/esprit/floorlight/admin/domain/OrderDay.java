package tn.esprit.floorlight.admin.domain;

import java.time.LocalDate;

/** Les ordres passés une journée (UTC), selon leur état au moment du calcul. */
public record OrderDay(
        LocalDate day,
        long placed,
        long filled,
        long partiallyFilled,
        long pending,
        long cancelled,
        long rejected,
        long expired) {}

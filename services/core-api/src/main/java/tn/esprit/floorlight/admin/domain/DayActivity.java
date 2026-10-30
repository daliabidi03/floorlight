package tn.esprit.floorlight.admin.domain;

import java.time.LocalDate;

/**
 * Une journée (UTC) de la plateforme : clients actifs (au moins une action au journal) et ordres
 * passés ce jour-là, selon leur état au moment du calcul (ADM-11).
 */
public record DayActivity(
        LocalDate day,
        long activeClients,
        long ordersPlaced,
        long ordersFilled,
        long ordersPartiallyFilled,
        long ordersPending,
        long ordersCancelled,
        long ordersRejected,
        long ordersExpired) {}

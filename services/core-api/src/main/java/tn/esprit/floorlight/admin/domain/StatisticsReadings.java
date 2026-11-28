package tn.esprit.floorlight.admin.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * Lectures des statistiques par jour (port ; réalisé en SQL, ADR-019) : jours clos dans les vues
 * matérialisées, la suite calculée à la demande par les mêmes fonctions.
 *
 * <p>{@code population} : tous les clients, les vrais (sans les comptes de parcours, AUD-28), ceux
 * de démonstration ou ceux des parcours.
 */
public interface StatisticsReadings {

    /** Toutes les lectures d'une période, sur un même instantané de la base. */
    Snapshot read(Instant from, Instant now, ClientPopulation population, int topInstrumentCount);

    /** Rafraîchit les vues des jours clos et avance leur limite au début du jour UTC courant. */
    void refreshClosedDays();

    /** La limite des jours clos : le début du jour UTC du dernier rafraîchissement réussi. */
    Instant closedUntil();

    record Snapshot(
            Map<LocalDate, Long> activeClientsByDay,
            Map<LocalDate, OrderDay> ordersByDay,
            List<DayVolume> volumes,
            List<InstrumentActivity> topInstruments,
            List<AlertCount> riskAlerts,
            Map<String, Long> auditedActions,
            ActiveClients activeClients,
            Instant closedUntil) {}
}

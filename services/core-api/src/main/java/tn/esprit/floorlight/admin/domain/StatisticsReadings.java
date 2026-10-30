package tn.esprit.floorlight.admin.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * Lectures des statistiques par jour (port ; réalisé en SQL, ADR-019) : jours clos dans les vues
 * matérialisées, la suite calculée à la demande par les mêmes fonctions.
 *
 * <p>{@code isDemo} : {@code null} pour tous les clients, sinon les seuls clients de démonstration
 * ({@code true}) ou les seuls vrais clients ({@code false}).
 */
public interface StatisticsReadings {

    /** Toutes les lectures d'une période, sur un même instantané de la base. */
    Snapshot read(Instant from, Instant now, Boolean isDemo, int topInstrumentCount);

    /** Rafraîchit les vues des jours clos et avance leur limite au début du jour UTC courant. */
    void refreshClosedDays();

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

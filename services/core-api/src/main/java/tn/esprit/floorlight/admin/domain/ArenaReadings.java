package tn.esprit.floorlight.admin.domain;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Lectures des statistiques de l'Arène (port ; réalisé en SQL, comme les autres statistiques,
 * ADR-019 D3) sur un même instantané de la base.
 *
 * <p>{@code population} : tous les comptes, les vrais (sans les comptes de parcours, AUD-28), ceux
 * de démonstration ou ceux des parcours.
 */
public interface ArenaReadings {

    Snapshot read(Instant from, Instant now, ClientPopulation population);

    /**
     * @param competitions concours qui finissent à {@code from} ou après
     * @param entries inscriptions faites entre {@code from} et {@code now}
     * @param completions réussites constatées, par code de défi
     */
    record Snapshot(List<CompetitionRow> competitions, long entries, Map<String, CompletionCount> completions) {

        public Snapshot {
            competitions = List.copyOf(competitions);
            completions = Map.copyOf(completions);
        }
    }

    record CompetitionRow(
            UUID id,
            String title,
            Instant startsAt,
            Instant endsAt,
            Instant archivedAt,
            long participants,
            long tradingParticipants,
            Double bestScore,
            Double medianScore) {}

    record CompletionCount(long accounts, long achievedInPeriod) {}
}

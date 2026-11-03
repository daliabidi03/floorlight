package tn.esprit.floorlight.admin.domain;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Lectures des statistiques de l'Arène (port ; réalisé en SQL, comme les autres statistiques,
 * ADR-019 D3) sur un même instantané de la base.
 *
 * <p>{@code isDemo} : {@code null} pour tous les comptes, sinon les seuls comptes de démonstration
 * ({@code true}) ou les seuls vrais ({@code false}).
 */
public interface ArenaReadings {

    Snapshot read(Instant from, Instant now, Boolean isDemo);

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

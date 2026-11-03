package tn.esprit.floorlight.challenges.domain;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** Inscriptions aux concours (port du domaine, réalisé en SQL). */
public interface CompetitionEntries {

    void add(CompetitionEntry entry);

    Optional<CompetitionEntry> find(UUID competitionId, UUID userId);

    List<CompetitionEntry> findByCompetition(UUID competitionId);

    List<CompetitionEntry> findByUser(UUID userId);

    /** Nombre d'inscrits de chaque concours. */
    Map<UUID, Integer> countByCompetition();

    void saveFinal(UUID competitionId, UUID userId, CompetitionEntry.FinalStanding finalStanding);
}

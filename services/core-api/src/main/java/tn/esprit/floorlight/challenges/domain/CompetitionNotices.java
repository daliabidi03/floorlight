package tn.esprit.floorlight.challenges.domain;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Ce que le formateur fait d'un concours après l'avoir écrit (EXT-156) : le publier, puis y écrire
 * des annonces. Port du domaine, réalisé en SQL.
 */
public interface CompetitionNotices {

    /** Le moment de publication de chaque concours donné ; absent : brouillon. */
    Map<UUID, Instant> publishedAt(Collection<UUID> competitionIds);

    void publish(UUID competitionId, Instant at);

    void announce(Announcement announcement);

    /** Les annonces d'un concours, la plus récente d'abord. */
    List<Announcement> announcementsOf(UUID competitionId);

    record Announcement(UUID id, UUID competitionId, UUID authorId, String message, Instant createdAt) {}
}

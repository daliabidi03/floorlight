package tn.esprit.floorlight.challenges.application;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import tn.esprit.floorlight.challenges.domain.Competition;
import tn.esprit.floorlight.challenges.domain.CompetitionEntry;
import tn.esprit.floorlight.challenges.domain.CompetitionNotices;
import tn.esprit.floorlight.challenges.domain.CompetitionStatus;

/**
 * Un concours vu par un élève : son état du moment, ses inscrits, l'inscription de l'élève, sa
 * publication (vide : brouillon, EXT-156) et les annonces du formateur.
 */
public record CompetitionView(
        Competition competition,
        CompetitionStatus status,
        int participantCount,
        Optional<CompetitionEntry> myEntry,
        Optional<Instant> publishedAt,
        List<CompetitionNotices.Announcement> announcements) {

    public CompetitionView {
        announcements = List.copyOf(announcements);
    }
}

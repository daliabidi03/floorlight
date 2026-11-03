package tn.esprit.floorlight.challenges.domain;

import java.time.Instant;
import java.util.UUID;

/**
 * Un concours (FOR-06) : ce qu'en a écrit le formateur, et ce que le temps en a fait (archivé,
 * classement final figé).
 */
public record Competition(
        UUID id,
        CompetitionDraft draft,
        UUID createdBy,
        Instant createdAt,
        Instant updatedAt,
        Instant archivedAt,
        Instant finalizedAt) {

    public CompetitionStatus statusAt(Instant now) {
        if (now.isBefore(draft.startsAt())) {
            return CompetitionStatus.UPCOMING;
        }
        return now.isBefore(draft.endsAt()) ? CompetitionStatus.RUNNING : CompetitionStatus.FINISHED;
    }

    public boolean isArchived() {
        return archivedAt != null;
    }

    public boolean isFinalized() {
        return finalizedAt != null;
    }

    /** On s'inscrit jusqu'à la fin, même en cours de concours (on trade alors moins longtemps). */
    public boolean isOpenForEntriesAt(Instant now) {
        return !isArchived() && now.isBefore(draft.endsAt());
    }

    /** Ses règles ne changent plus une fois commencé : les inscrits jouent sur ce qu'ils ont lu. */
    public boolean isEditableAt(Instant now) {
        return !isArchived() && now.isBefore(draft.startsAt());
    }
}

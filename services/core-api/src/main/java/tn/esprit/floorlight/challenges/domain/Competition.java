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
        Instant finalizedAt,
        /** Le code d'invitation d'un concours privé entre amis (EXT-244) ; null pour un concours public. */
        String joinCode) {

    /** Un concours public, écrit par un formateur. */
    public Competition(
            UUID id,
            CompetitionDraft draft,
            UUID createdBy,
            Instant createdAt,
            Instant updatedAt,
            Instant archivedAt,
            Instant finalizedAt) {
        this(id, draft, createdBy, createdAt, updatedAt, archivedAt, finalizedAt, null);
    }

    public boolean isPrivate() {
        return joinCode != null;
    }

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

    /**
     * On s'inscrit en cours de concours, mais pas dans son dernier cinquième (EXT-156) : on trade
     * alors moins longtemps, sans rejoindre un concours presque fini pour un rang de hasard.
     */
    public boolean isOpenForEntriesAt(Instant now) {
        return !isArchived() && now.isBefore(entriesCloseAt());
    }

    /** Le moment où les inscriptions ferment. */
    public Instant entriesCloseAt() {
        long total =
                java.time.Duration.between(draft.startsAt(), draft.endsAt()).toSeconds();
        return draft.endsAt().minusSeconds(Math.round(total * CompetitionRules.LATE_ENTRY_SHARE));
    }

    /** Ses règles ne changent plus une fois commencé : les inscrits jouent sur ce qu'ils ont lu. */
    public boolean isEditableAt(Instant now) {
        return !isArchived() && now.isBefore(draft.startsAt());
    }
}

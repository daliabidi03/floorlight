package tn.esprit.floorlight.notifications.domain;

import java.time.Instant;
import java.util.UUID;

/**
 * Une annonce de l'administration (EXT-55) : à tous les comptes actifs ({@code audience} = {@code ALL})
 * ou à ceux d'un rôle ({@code TRADER}…).
 */
public record Announcement(
        UUID id, UUID authorId, String audience, String title, String body, int recipients, Instant sentAt) {

    public static final String EVERYONE = "ALL";
    public static final int MAX_TITLE_LENGTH = 120;
    public static final int MAX_BODY_LENGTH = 2_000;
}

package tn.esprit.floorlight.notifications.domain;

import java.util.Objects;
import java.util.UUID;

/**
 * Une notification à remettre : rédigée par le serveur, en français, sans donnée d'un tiers (ADR-052
 * D7). Le lien est une adresse de Floorlight, jamais d'un autre site.
 */
public record NotificationDraft(UUID userId, NotificationType type, String title, String body, String link) {

    static final int MAX_TITLE_LENGTH = 120;
    static final int MAX_BODY_LENGTH = 2_000;

    public NotificationDraft {
        Objects.requireNonNull(userId, "userId");
        Objects.requireNonNull(type, "type");
        title = shortened(Objects.requireNonNull(title, "title"), MAX_TITLE_LENGTH);
        body = shortened(Objects.requireNonNull(body, "body"), MAX_BODY_LENGTH);
        if (link != null && (!link.startsWith("/") || link.startsWith("//"))) {
            throw new IllegalArgumentException("lien interne attendu : " + link);
        }
    }

    private static String shortened(String text, int maxLength) {
        String trimmed = text.strip();
        return trimmed.length() <= maxLength ? trimmed : trimmed.substring(0, maxLength - 1) + "…";
    }
}

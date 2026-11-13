package tn.esprit.floorlight.notifications.domain;

import java.util.Objects;
import java.util.UUID;

/**
 * Une notification à remettre : rédigée par le serveur, en français, sans donnée d'un tiers (ADR-052
 * D7). Le lien est une adresse de Floorlight, jamais d'un autre site.
 *
 * @param summary ce qui s'est passé, en une ligne, avec l'objet et le chiffre clé (EXT-101) :
 *     « Achat de 10 KO exécuté à 61,20 USD »
 * @param groupKey les notifications répétitives (même clé, à la suite) sont regroupées à l'écran
 * @param subjectName qui : nul pour « Vous » ; sinon l'auteur (« Administration ») ou l'utilisateur
 *     concerné, pour une notification adressée à un administrateur
 */
public record NotificationDraft(
        UUID userId,
        NotificationType type,
        String title,
        String body,
        String link,
        String summary,
        String groupKey,
        String subjectName) {

    static final int MAX_TITLE_LENGTH = 120;
    static final int MAX_SUMMARY_LENGTH = 160;
    static final int MAX_BODY_LENGTH = 2_000;

    /** Sans résumé propre : le titre en tient lieu, chaque type forme son groupe. */
    public NotificationDraft(UUID userId, NotificationType type, String title, String body, String link) {
        this(userId, type, title, body, link, title, type.name(), null);
    }

    public NotificationDraft {
        Objects.requireNonNull(userId, "userId");
        Objects.requireNonNull(type, "type");
        title = shortened(Objects.requireNonNull(title, "title"), MAX_TITLE_LENGTH);
        body = shortened(Objects.requireNonNull(body, "body"), MAX_BODY_LENGTH);
        summary = shortened(summary == null || summary.isBlank() ? title : summary, MAX_SUMMARY_LENGTH);
        groupKey = groupKey == null || groupKey.isBlank() ? type.name() : groupKey;
        if (link != null && (!link.startsWith("/") || link.startsWith("//"))) {
            throw new IllegalArgumentException("lien interne attendu : " + link);
        }
    }

    private static String shortened(String text, int maxLength) {
        String trimmed = text.strip();
        return trimmed.length() <= maxLength ? trimmed : trimmed.substring(0, maxLength - 1) + "…";
    }
}

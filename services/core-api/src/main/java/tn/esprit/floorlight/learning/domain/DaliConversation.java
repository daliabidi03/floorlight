package tn.esprit.floorlight.learning.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import tn.esprit.floorlight.shared.SensitiveText;

/**
 * Une conversation avec Dali (EXT-116, ADR-082) : à un seul compte, avec son titre (la première
 * question, raccourcie, ou le nom que son titulaire lui donne). Le titre est chiffré en base
 * ({@link SensitiveText}) : il répète ce que la personne a écrit.
 */
@Entity
@Table(name = "dali_conversations")
public class DaliConversation {

    /** Un titre tient sur une ligne de la liste. */
    public static final int MAX_TITLE_LENGTH = 80;

    private static final String ELLIPSIS = "…";

    @Id
    private UUID id;

    @Column(name = "user_id")
    private UUID userId;

    private SensitiveText title;

    @Column(name = "created_at")
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    protected DaliConversation() {
        // Pour JPA
    }

    private DaliConversation(UUID id, UUID userId, String title, Instant now) {
        this.id = id;
        this.userId = userId;
        this.title = new SensitiveText(title);
        this.createdAt = now;
        this.updatedAt = now;
    }

    /** Une nouvelle conversation, titrée par sa première question. */
    public static DaliConversation start(UUID userId, String firstQuestion, Instant now) {
        return new DaliConversation(UUID.randomUUID(), userId, titleOf(firstQuestion), now);
    }

    /** Un titre d'une ligne : espaces resserrés, coupé à 80 signes avec « … ». */
    public static String titleOf(String text) {
        String line = text.strip().replaceAll("\\s+", " ");
        return line.length() <= MAX_TITLE_LENGTH
                ? line
                : line.substring(0, MAX_TITLE_LENGTH - ELLIPSIS.length()).strip() + ELLIPSIS;
    }

    public void rename(String newTitle, Instant now) {
        String line = titleOf(newTitle);
        if (line.isEmpty()) {
            throw new IllegalArgumentException("Un titre ne peut pas être vide.");
        }
        this.title = new SensitiveText(line);
        this.updatedAt = now;
    }

    /** Un nouvel échange : la conversation remonte en tête de la liste. */
    public void touch(Instant now) {
        this.updatedAt = now;
    }

    public UUID id() {
        return id;
    }

    public UUID userId() {
        return userId;
    }

    public String title() {
        return title.value();
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant updatedAt() {
        return updatedAt;
    }
}

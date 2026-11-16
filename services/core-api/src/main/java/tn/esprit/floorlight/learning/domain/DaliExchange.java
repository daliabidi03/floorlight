package tn.esprit.floorlight.learning.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.time.Instant;
import java.util.UUID;
import tn.esprit.floorlight.shared.SensitiveText;

/**
 * Un échange d'une conversation avec Dali (EXT-116) : la question, puis la réponse telle qu'elle a
 * été rendue (JSON), pour la réafficher à l'identique. Les deux sont chiffrées en base.
 */
@Entity
@Table(name = "dali_exchanges")
@IdClass(DaliExchange.Key.class)
public class DaliExchange {

    /** La clé : la conversation et le rang de l'échange (1, 2…). */
    public record Key(UUID conversationId, int position) implements Serializable {

        public Key() {
            this(null, 0);
        }
    }

    @Id
    @Column(name = "conversation_id")
    private UUID conversationId;

    @Id
    private int position;

    private SensitiveText question;

    private SensitiveText answer;

    @Column(name = "asked_at")
    private Instant askedAt;

    protected DaliExchange() {
        // Pour JPA
    }

    public DaliExchange(UUID conversationId, int position, String question, String answer, Instant askedAt) {
        this.conversationId = conversationId;
        this.position = position;
        this.question = new SensitiveText(question);
        this.answer = new SensitiveText(answer);
        this.askedAt = askedAt;
    }

    public UUID conversationId() {
        return conversationId;
    }

    public int position() {
        return position;
    }

    public String question() {
        return question.value();
    }

    /** La réponse rendue, en JSON. */
    public String answer() {
        return answer.value();
    }

    public Instant askedAt() {
        return askedAt;
    }
}

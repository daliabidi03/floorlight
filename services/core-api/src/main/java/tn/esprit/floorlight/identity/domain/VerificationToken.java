package tn.esprit.floorlight.identity.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** Jeton à usage unique (vérification d'e-mail, mot de passe oublié, invitation, défi 2FA), stocké haché. */
@Entity
@Table(name = "verification_tokens")
public class VerificationToken {

    @Id
    private UUID id;

    @Column(name = "user_id")
    private UUID userId;

    @Enumerated(EnumType.STRING)
    private TokenPurpose purpose;

    @Column(name = "token_hash")
    private String tokenHash;

    @Column(name = "created_at")
    private Instant createdAt;

    @Column(name = "expires_at")
    private Instant expiresAt;

    @Column(name = "used_at")
    private Instant usedAt;

    /** Réservé à JPA. */
    protected VerificationToken() {}

    public static VerificationToken issue(UUID userId, TokenPurpose purpose, String tokenHash, Instant now) {
        VerificationToken token = new VerificationToken();
        token.id = UUID.randomUUID();
        token.userId = userId;
        token.purpose = purpose;
        token.tokenHash = tokenHash;
        token.createdAt = now;
        token.expiresAt = now.plus(purpose.lifetime());
        return token;
    }

    /** Utilisable : bon usage, jamais utilisé, pas expiré. */
    public boolean isUsableFor(TokenPurpose expectedPurpose, Instant now) {
        return purpose == expectedPurpose && usedAt == null && now.isBefore(expiresAt);
    }

    public void markUsed(Instant now) {
        if (usedAt == null) {
            usedAt = now;
        }
    }

    public UUID userId() {
        return userId;
    }

    public TokenPurpose purpose() {
        return purpose;
    }
}

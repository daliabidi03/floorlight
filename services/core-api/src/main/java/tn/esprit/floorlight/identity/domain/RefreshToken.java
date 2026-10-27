package tn.esprit.floorlight.identity.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/**
 * Jeton de rafraîchissement (ADR-005 §1) : seule son empreinte SHA-256 est enregistrée. Les jetons
 * d'une même connexion forment une famille ; chaque rafraîchissement révoque le jeton présenté et
 * en émet un nouveau de la même famille.
 */
@Entity
@Table(name = "refresh_tokens")
public class RefreshToken {

    @Id
    private UUID id;

    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "token_hash")
    private String tokenHash;

    @Column(name = "family_id")
    private UUID familyId;

    @Column(name = "created_at")
    private Instant createdAt;

    @Column(name = "expires_at")
    private Instant expiresAt;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    /** Réservé à JPA. */
    protected RefreshToken() {}

    private RefreshToken(UUID userId, String tokenHash, UUID familyId, Instant now, Duration lifetime) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.tokenHash = tokenHash;
        this.familyId = familyId;
        this.createdAt = now;
        this.expiresAt = now.plus(lifetime);
    }

    /** Premier jeton d'une nouvelle connexion : nouvelle famille. */
    public static RefreshToken startFamily(UUID userId, String tokenHash, Instant now, Duration lifetime) {
        return new RefreshToken(userId, tokenHash, UUID.randomUUID(), now, lifetime);
    }

    /** Jeton suivant de la même famille, après rotation. */
    public RefreshToken rotate(String nextTokenHash, Instant now, Duration lifetime) {
        revoke(now);
        return new RefreshToken(userId, nextTokenHash, familyId, now, lifetime);
    }

    public void revoke(Instant now) {
        if (revokedAt == null) {
            revokedAt = now;
        }
    }

    public boolean isRevoked() {
        return revokedAt != null;
    }

    public boolean isExpired(Instant now) {
        return !now.isBefore(expiresAt);
    }

    public UUID id() {
        return id;
    }

    public UUID userId() {
        return userId;
    }

    public UUID familyId() {
        return familyId;
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant expiresAt() {
        return expiresAt;
    }
}

package tn.esprit.floorlight.identity.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import tn.esprit.floorlight.shared.SensitiveText;

/**
 * Jeton de rafraîchissement (ADR-005 §1) : seule son empreinte SHA-256 est enregistrée. Les jetons
 * d'une même connexion forment une famille ; chaque rafraîchissement révoque le jeton présenté et
 * en émet un nouveau de la même famille.
 *
 * <p>Fenêtre de grâce : un jeton remplacé garde, chiffrée, la paire remise à sa rotation. Présenté
 * de nouveau peu après (deux rechargements de page rapprochés : la réponse du premier n'est jamais
 * arrivée au navigateur), il rend la même paire au lieu d'être pris pour une réutilisation.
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

    /** Pour un jeton remplacé : l'instant de sa rotation. */
    @Column(name = "revoked_at")
    private Instant revokedAt;

    @Column(name = "successor_id")
    private UUID successorId;

    @Column(name = "issued_access_token")
    private SensitiveText issuedAccessToken;

    @Column(name = "issued_access_token_expires_at")
    private Instant issuedAccessTokenExpiresAt;

    @Column(name = "issued_refresh_token")
    private SensitiveText issuedRefreshToken;

    /** L'appareil de la connexion (« Chrome sur macOS ») ; nul s'il n'est pas connu (EXT-102). */
    @Column(name = "device_label")
    private String deviceLabel;

    /** Réservé à JPA. */
    protected RefreshToken() {}

    private RefreshToken(
            UUID userId, String tokenHash, UUID familyId, String deviceLabel, Instant now, Duration lifetime) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.tokenHash = tokenHash;
        this.familyId = familyId;
        this.deviceLabel = deviceLabel == null || deviceLabel.isBlank() ? null : deviceLabel.strip();
        this.createdAt = now;
        this.expiresAt = now.plus(lifetime);
    }

    /** Premier jeton d'une nouvelle connexion : nouvelle famille. */
    public static RefreshToken startFamily(UUID userId, String tokenHash, Instant now, Duration lifetime) {
        return startFamily(userId, tokenHash, null, now, lifetime);
    }

    /** Premier jeton d'une nouvelle connexion, depuis cet appareil (EXT-102). */
    public static RefreshToken startFamily(
            UUID userId, String tokenHash, String deviceLabel, Instant now, Duration lifetime) {
        return new RefreshToken(userId, tokenHash, UUID.randomUUID(), deviceLabel, now, lifetime);
    }

    /**
     * Jeton suivant de la même famille, après rotation. Le jeton remplacé retient la paire remise
     * (dont {@code nextTokenHash} est l'empreinte du jeton de rafraîchissement) pour la fenêtre de grâce.
     */
    public RefreshToken rotate(String nextTokenHash, IssuedTokenPair issuedPair, Instant now, Duration lifetime) {
        revoke(now);
        RefreshToken successor = new RefreshToken(userId, nextTokenHash, familyId, deviceLabel, now, lifetime);
        successorId = successor.id;
        issuedAccessToken = issuedPair.accessToken();
        issuedAccessTokenExpiresAt = issuedPair.accessTokenExpiresAt();
        issuedRefreshToken = issuedPair.refreshToken();
        return successor;
    }

    /**
     * Paire remise à la rotation, si ce jeton est présenté de nouveau moins de {@code gracePeriod}
     * après. Ensuite, ou si le jeton a été révoqué sans rotation (déconnexion), c'est une réutilisation.
     */
    public Optional<IssuedTokenPair> pairIssuedWithin(Duration gracePeriod, Instant now) {
        if (successorId == null || issuedRefreshToken == null || !now.isBefore(revokedAt.plus(gracePeriod))) {
            return Optional.empty();
        }
        return Optional.of(new IssuedTokenPair(issuedAccessToken, issuedAccessTokenExpiresAt, issuedRefreshToken));
    }

    /** Fin de la fenêtre de grâce : la paire n'a plus de raison d'être gardée. */
    public void forgetIssuedPair() {
        issuedAccessToken = null;
        issuedAccessTokenExpiresAt = null;
        issuedRefreshToken = null;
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

    public Optional<String> deviceLabel() {
        return Optional.ofNullable(deviceLabel);
    }

    public String tokenHash() {
        return tokenHash;
    }

    /** Jeton émis à la rotation de celui-ci ; vide s'il n'a pas été remplacé. */
    public Optional<UUID> successorId() {
        return Optional.ofNullable(successorId);
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant expiresAt() {
        return expiresAt;
    }
}

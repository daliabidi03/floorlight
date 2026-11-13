package tn.esprit.floorlight.identity.application;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.identity.domain.AccessTokenIssuer;
import tn.esprit.floorlight.identity.domain.AccessTokenIssuer.IssuedAccessToken;
import tn.esprit.floorlight.identity.domain.IssuedTokenPair;
import tn.esprit.floorlight.identity.domain.OpaqueToken;
import tn.esprit.floorlight.identity.domain.RefreshToken;
import tn.esprit.floorlight.identity.domain.RefreshTokens;
import tn.esprit.floorlight.identity.domain.RoleCatalog;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.shared.SensitiveText;

/**
 * Sessions : jeton d'accès JWT + famille de jetons de rafraîchissement (ADR-005 §1). Appelé dans la
 * transaction du cas d'usage qui ouvre ou ferme la session.
 */
@Service
class SessionService {

    private final RefreshTokens refreshTokens;
    private final RoleCatalog roleCatalog;
    private final AccessTokenIssuer accessTokenIssuer;
    private final IdentityProperties properties;
    private final SecureRandom random = new SecureRandom();

    SessionService(
            RefreshTokens refreshTokens,
            RoleCatalog roleCatalog,
            AccessTokenIssuer accessTokenIssuer,
            IdentityProperties properties) {
        this.refreshTokens = refreshTokens;
        this.roleCatalog = roleCatalog;
        this.accessTokenIssuer = accessTokenIssuer;
        this.properties = properties;
    }

    /** Nouvelle connexion : nouvelle famille de jetons de rafraîchissement. */
    SessionTokens open(UserAccount user, Instant now) {
        return open(user, now, null);
    }

    /** Nouvelle connexion depuis cet appareil (« Chrome sur macOS »), gardé pour ses sessions (EXT-102). */
    SessionTokens open(UserAccount user, Instant now, String deviceLabel) {
        OpaqueToken refresh = OpaqueToken.generate(random);
        RefreshToken first = refreshTokens.save(RefreshToken.startFamily(
                user.id(), refresh.hash(), deviceLabel, now, properties.refreshTokenLifetime()));
        return tokensFor(user, refresh, now, first.familyId());
    }

    /**
     * Les sessions encore ouvertes d'un compte (EXT-102) : une par famille dont un jeton n'est ni
     * révoqué ni expiré ; ouverte au premier jeton, active au dernier ; la plus récente d'abord.
     */
    List<ActiveSession> activeSessions(UUID userId, UUID currentSessionId, Instant now) {
        Map<UUID, List<RefreshToken>> families =
                refreshTokens.findByUserId(userId).stream().collect(Collectors.groupingBy(RefreshToken::familyId));
        List<ActiveSession> active = new ArrayList<>();
        families.forEach((familyId, tokens) -> tokens.stream()
                .filter(token -> !token.isRevoked() && !token.isExpired(now))
                .findFirst()
                .ifPresent(live -> active.add(new ActiveSession(
                        familyId,
                        live.deviceLabel().orElse(null),
                        tokens.stream()
                                .map(RefreshToken::createdAt)
                                .min(Comparator.naturalOrder())
                                .orElseThrow(),
                        tokens.stream()
                                .map(RefreshToken::createdAt)
                                .max(Comparator.naturalOrder())
                                .orElseThrow(),
                        familyId.equals(currentSessionId)))));
        active.sort(Comparator.comparing(ActiveSession::lastActiveAt).reversed());
        return active;
    }

    /** Une famille de ce compte, ou rien : on ne ferme jamais la session d'un autre. */
    boolean belongsTo(UUID familyId, UUID userId) {
        return refreshTokens.findByFamilyId(familyId).stream()
                .anyMatch(token -> token.userId().equals(userId));
    }

    /**
     * Rotation : le jeton présenté est révoqué, son successeur appartient à la même famille. Le
     * jeton présenté garde la paire remise, pour la fenêtre de grâce.
     */
    SessionTokens rotate(RefreshToken presented, UserAccount user, Instant now) {
        OpaqueToken next = OpaqueToken.generate(random);
        SessionTokens tokens = tokensFor(user, next, now, presented.familyId());
        IssuedTokenPair issuedPair = new IssuedTokenPair(
                new SensitiveText(tokens.accessToken()),
                tokens.accessTokenExpiresAt(),
                new SensitiveText(tokens.refreshToken()));
        refreshTokens.save(presented.rotate(next.hash(), issuedPair, now, properties.refreshTokenLifetime()));
        return tokens;
    }

    /**
     * Fenêtre de grâce (ADR-005 §1) : un jeton remplacé il y a moins de
     * {@code refresh-token-grace-period} rend la même paire, sans nouvelle session, tant que son
     * successeur est actif. Vide sinon : c'est alors une réutilisation.
     */
    Optional<SessionTokens> replayRotation(RefreshToken presented, Instant now) {
        Optional<IssuedTokenPair> issuedPair = presented.pairIssuedWithin(properties.refreshTokenGracePeriod(), now);
        Optional<RefreshToken> activeSuccessor = presented
                .successorId()
                .flatMap(refreshTokens::findById)
                .filter(successor -> !successor.isRevoked() && !successor.isExpired(now));
        if (issuedPair.isEmpty() || activeSuccessor.isEmpty()) {
            return Optional.empty();
        }
        IssuedTokenPair pair = issuedPair.get();
        return Optional.of(new SessionTokens(
                pair.accessToken().value(),
                pair.accessTokenExpiresAt(),
                pair.refreshToken().value(),
                activeSuccessor.get().expiresAt()));
    }

    /** Fin de la fenêtre de grâce : les paires gardées par les jetons remplacés sont effacées. */
    void forgetIssuedPairsRotatedBefore(Instant limit) {
        refreshTokens.findHoldingAnIssuedPairRotatedBefore(limit).forEach(RefreshToken::forgetIssuedPair);
    }

    private SessionTokens tokensFor(UserAccount user, OpaqueToken refresh, Instant now, UUID sessionId) {
        IssuedAccessToken access = accessTokenIssuer.issue(
                user.id(), user.roleCodes(), roleCatalog.permissionsOf(user.roles()), user.accountType(), sessionId);
        return new SessionTokens(
                access.value(), access.expiresAt(), refresh.value(), now.plus(properties.refreshTokenLifetime()));
    }

    void revokeFamily(UUID familyId, Instant now) {
        refreshTokens.findByFamilyId(familyId).forEach(token -> token.revoke(now));
    }

    /** Ferme toutes les sessions d'un utilisateur (mot de passe changé, compte désactivé ou supprimé). */
    void revokeAll(UUID userId, Instant now) {
        refreshTokens.findByUserId(userId).forEach(token -> token.revoke(now));
    }
}

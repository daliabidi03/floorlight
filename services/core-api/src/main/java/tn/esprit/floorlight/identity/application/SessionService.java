package tn.esprit.floorlight.identity.application;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.identity.domain.AccessTokenIssuer;
import tn.esprit.floorlight.identity.domain.AccessTokenIssuer.IssuedAccessToken;
import tn.esprit.floorlight.identity.domain.OpaqueToken;
import tn.esprit.floorlight.identity.domain.RefreshToken;
import tn.esprit.floorlight.identity.domain.RefreshTokens;
import tn.esprit.floorlight.identity.domain.RoleCatalog;
import tn.esprit.floorlight.identity.domain.UserAccount;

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
        OpaqueToken refresh = OpaqueToken.generate(random);
        refreshTokens.save(RefreshToken.startFamily(user.id(), refresh.hash(), now, properties.refreshTokenLifetime()));
        return tokensFor(user, refresh, now);
    }

    /** Rotation : le jeton présenté est révoqué, son successeur appartient à la même famille. */
    SessionTokens rotate(RefreshToken presented, UserAccount user, Instant now) {
        OpaqueToken next = OpaqueToken.generate(random);
        refreshTokens.save(presented.rotate(next.hash(), now, properties.refreshTokenLifetime()));
        return tokensFor(user, next, now);
    }

    private SessionTokens tokensFor(UserAccount user, OpaqueToken refresh, Instant now) {
        IssuedAccessToken access = accessTokenIssuer.issue(
                user.id(), user.roleCodes(), roleCatalog.permissionsOf(user.roles()), user.accountType());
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

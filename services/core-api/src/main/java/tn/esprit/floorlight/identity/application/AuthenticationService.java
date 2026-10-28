package tn.esprit.floorlight.identity.application;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.EmailFingerprint;
import tn.esprit.floorlight.identity.domain.EmailIdentity;
import tn.esprit.floorlight.identity.domain.IdentityMailer;
import tn.esprit.floorlight.identity.domain.OpaqueToken;
import tn.esprit.floorlight.identity.domain.PasswordHasher;
import tn.esprit.floorlight.identity.domain.RefreshToken;
import tn.esprit.floorlight.identity.domain.RefreshTokens;
import tn.esprit.floorlight.identity.domain.TokenPurpose;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;
import tn.esprit.floorlight.identity.domain.VerificationToken;
import tn.esprit.floorlight.identity.domain.VerificationTokens;
import tn.esprit.floorlight.shared.AuditAction;

/**
 * Connexion, double authentification, rafraîchissement et déconnexion (SEC-01, ADR-005 §1-2).
 *
 * <p>Chaque échec est enregistré (compteur, verrouillage, journal d'audit) dans une transaction qui
 * est validée : c'est pourquoi un refus est un résultat et non une exception.
 */
@Service
public class AuthenticationService {

    private final UserAccounts accounts;
    private final RefreshTokens refreshTokens;
    private final VerificationTokens verificationTokens;
    private final PasswordHasher passwordHasher;
    private final EmailFingerprint emailFingerprint;
    private final IdentityMailer mailer;
    private final SessionService sessions;
    private final SecondFactor secondFactor;
    private final IdentityAudit audit;
    private final IdentityProperties properties;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();
    /** Haché une fois : vérifier un mot de passe prend le même temps, que le compte existe ou non. */
    private final String unknownAccountHash;

    AuthenticationService(
            UserAccounts accounts,
            RefreshTokens refreshTokens,
            VerificationTokens verificationTokens,
            PasswordHasher passwordHasher,
            EmailFingerprint emailFingerprint,
            IdentityMailer mailer,
            SessionService sessions,
            SecondFactor secondFactor,
            IdentityAudit audit,
            IdentityProperties properties,
            Clock clock) {
        this.accounts = accounts;
        this.refreshTokens = refreshTokens;
        this.verificationTokens = verificationTokens;
        this.passwordHasher = passwordHasher;
        this.emailFingerprint = emailFingerprint;
        this.mailer = mailer;
        this.sessions = sessions;
        this.secondFactor = secondFactor;
        this.audit = audit;
        this.properties = properties;
        this.clock = clock;
        this.unknownAccountHash =
                passwordHasher.hash(OpaqueToken.generate(random).value());
    }

    @Transactional
    public LoginOutcome login(String email, String password) {
        Instant now = clock.instant();
        String lookup = emailFingerprint.of(EmailIdentity.normalize(email));
        // Ligne réservée : deux connexions simultanées au même compte passent l'une après l'autre
        Optional<UserAccount> found = accounts.findByEmailLookupForUpdate(lookup);
        String expectedHash = found.flatMap(UserAccount::passwordHash).orElse(unknownAccountHash);
        boolean isPasswordCorrect = passwordHasher.matches(password, expectedHash);
        if (found.isEmpty()) {
            audit.anonymousLoginFailure("UNKNOWN_ACCOUNT");
            return new LoginOutcome.Rejected();
        }
        UserAccount user = found.get();
        if (user.isLocked(now)) {
            audit.ownAction(user, AuditAction.LOGIN_FAILED, Map.of("reason", "ACCOUNT_LOCKED"));
            return new LoginOutcome.Rejected();
        }
        if (!isPasswordCorrect || user.passwordHash().isEmpty()) {
            return registerFailure(user, now, "WRONG_PASSWORD");
        }
        if (user.status() == AccountStatus.PENDING_VERIFICATION) {
            return new LoginOutcome.EmailNotVerified();
        }
        if (user.status() != AccountStatus.ACTIVE) {
            audit.ownAction(
                    user,
                    AuditAction.LOGIN_FAILED,
                    Map.of("reason", "ACCOUNT_" + user.status().name()));
            return new LoginOutcome.Rejected();
        }
        if (user.isTotpEnabled()) {
            OpaqueToken challenge = OpaqueToken.generate(random);
            verificationTokens.save(VerificationToken.issue(user.id(), TokenPurpose.TOTP_LOGIN, challenge.hash(), now));
            return new LoginOutcome.TotpRequired(challenge.value());
        }
        return new LoginOutcome.Authenticated(completeLogin(user, now));
    }

    /** Seconde étape d'une connexion avec 2FA : le code de l'application d'authentification. */
    @Transactional
    public LoginOutcome completeTotpLogin(String challengeToken, String code) {
        Instant now = clock.instant();
        Optional<VerificationToken> challenge = verificationTokens
                .findByTokenHash(OpaqueToken.hashOf(challengeToken))
                .filter(token -> token.isUsableFor(TokenPurpose.TOTP_LOGIN, now));
        if (challenge.isEmpty()) {
            return new LoginOutcome.Rejected();
        }
        UserAccount user =
                accounts.findByIdForUpdate(challenge.get().userId()).orElseThrow(IdentityErrors::userNotFound);
        if (user.isLocked(now) || user.status() != AccountStatus.ACTIVE || !user.isTotpEnabled()) {
            return new LoginOutcome.Rejected();
        }
        if (!secondFactor.accepts(user, code, now)) {
            return registerFailure(user, now, "WRONG_TOTP_CODE");
        }
        challenge.get().markUsed(now);
        return new LoginOutcome.Authenticated(completeLogin(user, now));
    }

    private SessionTokens completeLogin(UserAccount user, Instant now) {
        user.registerSuccessfulLogin(now);
        audit.ownAction(user, AuditAction.LOGIN_SUCCEEDED);
        return sessions.open(user, now);
    }

    private LoginOutcome registerFailure(UserAccount user, Instant now, String reason) {
        boolean isNowLocked = user.registerFailedLogin(now, properties.lockoutPolicy());
        audit.ownAction(user, AuditAction.LOGIN_FAILED, Map.of("reason", reason));
        if (isNowLocked) {
            audit.ownAction(
                    user,
                    AuditAction.ACCOUNT_LOCKED,
                    Map.of("lockedUntil", String.valueOf(user.lockedUntil().orElseThrow())));
            user.email()
                    .ifPresent(email -> mailer.sendAccountLockedAlert(
                            email,
                            user.displayName(),
                            properties.lockoutPolicy().lockDuration()));
        }
        return new LoginOutcome.Rejected();
    }

    /**
     * Rafraîchissement avec rotation (ADR-005 §1). Un jeton remplacé pendant la fenêtre de grâce
     * rend la même paire (deux rechargements rapprochés). Au-delà, un jeton déjà révoqué
     * qui revient signale un vol probable : toute la famille est révoquée et l'incident est journalisé.
     */
    @Transactional
    public Optional<SessionTokens> refresh(String rawRefreshToken) {
        Instant now = clock.instant();
        Optional<RefreshToken> found = refreshTokens.findByTokenHash(OpaqueToken.hashOf(rawRefreshToken));
        if (found.isEmpty()) {
            return Optional.empty();
        }
        RefreshToken presented = found.get();
        Optional<UserAccount> user = accounts.findById(presented.userId());
        if (presented.isRevoked()) {
            Optional<SessionTokens> replayed = sessions.replayRotation(presented, now);
            if (replayed.isPresent()) {
                return replayed;
            }
            sessions.revokeFamily(presented.familyId(), now);
            user.ifPresent(account -> audit.ownAction(account, AuditAction.REFRESH_TOKEN_REUSED));
            return Optional.empty();
        }
        if (presented.isExpired(now) || user.isEmpty() || user.get().status() != AccountStatus.ACTIVE) {
            sessions.revokeFamily(presented.familyId(), now);
            return Optional.empty();
        }
        return Optional.of(sessions.rotate(presented, user.get(), now));
    }

    /** Déconnexion : la famille du jeton présenté est révoquée. Sans effet si le jeton est inconnu. */
    @Transactional
    public void logout(String rawRefreshToken) {
        Instant now = clock.instant();
        refreshTokens.findByTokenHash(OpaqueToken.hashOf(rawRefreshToken)).ifPresent(token -> {
            sessions.revokeFamily(token.familyId(), now);
            accounts.findById(token.userId()).ifPresent(user -> audit.ownAction(user, AuditAction.LOGOUT));
        });
    }
}

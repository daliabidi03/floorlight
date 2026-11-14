package tn.esprit.floorlight.identity.application;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.SecurityNotice;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.DeviceFingerprint;
import tn.esprit.floorlight.identity.domain.EmailFingerprint;
import tn.esprit.floorlight.identity.domain.EmailIdentity;
import tn.esprit.floorlight.identity.domain.IdentityMailer;
import tn.esprit.floorlight.identity.domain.KnownDevices;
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
    private final KnownDevices devices;
    private final IdentityNotices notices;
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
            KnownDevices devices,
            IdentityNotices notices,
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
        this.devices = devices;
        this.notices = notices;
        this.clock = clock;
        this.unknownAccountHash =
                passwordHasher.hash(OpaqueToken.generate(random).value());
    }

    public LoginOutcome login(String email, String password) {
        return login(email, password, DeviceFingerprint.UNKNOWN);
    }

    /** @param device l'appareil de la requête : inconnu de ce compte, il déclenche une alerte (EXT-52) */
    @Transactional
    public LoginOutcome login(String email, String password, DeviceFingerprint device) {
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
        return new LoginOutcome.Authenticated(completeLogin(user, now, device));
    }

    public LoginOutcome completeTotpLogin(String challengeToken, String code) {
        return completeTotpLogin(challengeToken, code, DeviceFingerprint.UNKNOWN);
    }

    /** Seconde étape d'une connexion avec 2FA : le code de l'application d'authentification. */
    @Transactional
    public LoginOutcome completeTotpLogin(String challengeToken, String code, DeviceFingerprint device) {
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
        return new LoginOutcome.Authenticated(completeLogin(user, now, device));
    }

    /**
     * Connexion dont l'identité a été prouvée ailleurs, par un fournisseur (ADR-051 D1) : les mêmes
     * règles qu'avec un mot de passe (compte actif, non verrouillé, 2FA si activée).
     */
    @Transactional
    public LoginOutcome continueVerifiedLogin(UUID userId, DeviceFingerprint device) {
        Instant now = clock.instant();
        UserAccount user = accounts.findByIdForUpdate(userId).orElseThrow(IdentityErrors::invalidToken);
        if (user.status() == AccountStatus.PENDING_VERIFICATION) {
            return new LoginOutcome.EmailNotVerified();
        }
        if (user.isLocked(now) || user.status() != AccountStatus.ACTIVE) {
            audit.ownAction(
                    user,
                    AuditAction.LOGIN_FAILED,
                    Map.of(
                            "reason",
                            user.isLocked(now)
                                    ? "ACCOUNT_LOCKED"
                                    : "ACCOUNT_" + user.status().name()));
            return new LoginOutcome.Rejected();
        }
        if (user.isTotpEnabled()) {
            OpaqueToken challenge = OpaqueToken.generate(random);
            verificationTokens.save(VerificationToken.issue(user.id(), TokenPurpose.TOTP_LOGIN, challenge.hash(), now));
            return new LoginOutcome.TotpRequired(challenge.value());
        }
        return new LoginOutcome.Authenticated(completeLogin(user, now, device));
    }

    private SessionTokens completeLogin(UserAccount user, Instant now, DeviceFingerprint device) {
        user.registerSuccessfulLogin(now);
        audit.ownAction(user, AuditAction.LOGIN_SUCCEEDED);
        alertIfNewDevice(user, device, now);
        return sessions.open(user, now, device.isUnknown() ? null : device.label());
    }

    /** Un appareil inconnu, sur un compte qui en connaissait d'autres : le titulaire est prévenu. */
    private void alertIfNewDevice(UserAccount user, DeviceFingerprint device, Instant now) {
        if (device.isUnknown()) {
            return;
        }
        KnownDevices.Recognition recognition = devices.remember(user.id(), emailFingerprint.of(device.material()), now);
        if (recognition == KnownDevices.Recognition.NEW_DEVICE) {
            user.email().ifPresent(email -> mailer.sendNewLoginAlert(email, user.displayName(), device.label(), now));
            notices.security(user.id(), SecurityNotice.Kind.NEW_LOGIN, device.label(), now);
        }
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

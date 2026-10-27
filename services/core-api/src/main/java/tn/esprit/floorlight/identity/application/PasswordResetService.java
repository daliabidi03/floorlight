package tn.esprit.floorlight.identity.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.EmailFingerprint;
import tn.esprit.floorlight.identity.domain.EmailIdentity;
import tn.esprit.floorlight.identity.domain.IdentityMailer;
import tn.esprit.floorlight.identity.domain.PasswordHasher;
import tn.esprit.floorlight.identity.domain.PasswordPolicy;
import tn.esprit.floorlight.identity.domain.TokenPurpose;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;
import tn.esprit.floorlight.shared.AuditAction;

/** Mot de passe oublié (SEC-01) : lien à usage unique valable 30 minutes, envoyé par e-mail. */
@Service
public class PasswordResetService {

    private final UserAccounts accounts;
    private final PasswordHasher passwordHasher;
    private final EmailFingerprint emailFingerprint;
    private final IdentityMailer mailer;
    private final OneTimeTokens oneTimeTokens;
    private final SessionService sessions;
    private final IdentityAudit audit;
    private final Clock clock;

    PasswordResetService(
            UserAccounts accounts,
            PasswordHasher passwordHasher,
            EmailFingerprint emailFingerprint,
            IdentityMailer mailer,
            OneTimeTokens oneTimeTokens,
            SessionService sessions,
            IdentityAudit audit,
            Clock clock) {
        this.accounts = accounts;
        this.passwordHasher = passwordHasher;
        this.emailFingerprint = emailFingerprint;
        this.mailer = mailer;
        this.oneTimeTokens = oneTimeTokens;
        this.sessions = sessions;
        this.audit = audit;
        this.clock = clock;
    }

    /** Toujours la même réponse : on ne révèle pas si l'adresse a un compte. */
    @Transactional
    public void requestReset(String email) {
        Instant now = clock.instant();
        accounts.findByEmailLookup(emailFingerprint.of(EmailIdentity.normalize(email)))
                .filter(user -> user.status() == AccountStatus.ACTIVE)
                .ifPresent(user -> {
                    String token = oneTimeTokens.issue(user.id(), TokenPurpose.PASSWORD_RESET, now);
                    mailer.sendPasswordReset(user.email().orElseThrow(), user.displayName(), token);
                    audit.ownAction(user, AuditAction.PASSWORD_RESET_REQUESTED);
                });
    }

    /** Nouveau mot de passe : toutes les sessions ouvertes sont fermées, le compte est déverrouillé. */
    @Transactional
    public void confirmReset(String rawToken, String newPassword) {
        Instant now = clock.instant();
        UserAccount user = accounts.findById(oneTimeTokens
                        .consume(rawToken, TokenPurpose.PASSWORD_RESET, now)
                        .userId())
                .filter(account -> account.status() == AccountStatus.ACTIVE)
                .orElseThrow(IdentityErrors::invalidToken);
        List<String> violations =
                PasswordPolicy.violations(newPassword, user.email().orElse(null), user.displayName());
        if (!violations.isEmpty()) {
            throw IdentityErrors.passwordPolicy(violations);
        }
        user.changePassword(passwordHasher.hash(newPassword), now);
        sessions.revokeAll(user.id(), now);
        audit.ownAction(user, AuditAction.PASSWORD_RESET_COMPLETED);
    }
}

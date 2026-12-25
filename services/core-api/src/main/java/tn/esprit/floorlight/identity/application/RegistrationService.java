package tn.esprit.floorlight.identity.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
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
import tn.esprit.floorlight.identity.domain.UserPreferences;
import tn.esprit.floorlight.identity.domain.UserPreferencesStore;
import tn.esprit.floorlight.shared.AuditAction;

/**
 * Inscription d'un client et vérification de son e-mail (SEC-01, CTX-01). La réponse est la même
 * que l'adresse soit nouvelle ou déjà inscrite : on ne peut pas tester quels e-mails ont un compte.
 */
@Service
public class RegistrationService {

    private final UserAccounts accounts;
    private final UserPreferencesStore preferencesStore;
    private final PasswordHasher passwordHasher;
    private final EmailFingerprint emailFingerprint;
    private final IdentityMailer mailer;
    private final OneTimeTokens oneTimeTokens;
    private final IdentityAudit audit;
    private final Clock clock;
    private final MailDelivery mailDelivery;

    RegistrationService(
            UserAccounts accounts,
            UserPreferencesStore preferencesStore,
            PasswordHasher passwordHasher,
            EmailFingerprint emailFingerprint,
            IdentityMailer mailer,
            OneTimeTokens oneTimeTokens,
            IdentityAudit audit,
            Clock clock,
            MailDelivery mailDelivery) {
        this.accounts = accounts;
        this.preferencesStore = preferencesStore;
        this.passwordHasher = passwordHasher;
        this.emailFingerprint = emailFingerprint;
        this.mailer = mailer;
        this.oneTimeTokens = oneTimeTokens;
        this.audit = audit;
        this.clock = clock;
        this.mailDelivery = mailDelivery;
    }

    @Transactional
    public boolean register(String email, String displayName, String password) {
        List<String> violations = PasswordPolicy.violations(password, EmailIdentity.normalize(email), displayName);
        if (!violations.isEmpty()) {
            throw IdentityErrors.passwordPolicy(violations);
        }
        Instant now = clock.instant();
        EmailIdentity emailIdentity = EmailIdentity.of(email, emailFingerprint);
        accounts.findByEmailLookup(emailIdentity.lookup())
                .ifPresentOrElse(
                        existing -> warnExistingAccount(existing, now),
                        () -> createAccount(emailIdentity, displayName, password, now));
        return !mailDelivery.isBypassed();
    }

    private void createAccount(EmailIdentity emailIdentity, String displayName, String password, Instant now) {
        UserAccount user = UserAccount.registerClient(
                UUID.randomUUID(), emailIdentity, displayName, passwordHasher.hash(password), now);
        if (mailDelivery.isBypassed()) {
            user.activateWithoutEmailConfirmation(now);
        }
        accounts.save(user);
        preferencesStore.save(UserPreferences.defaultsFor(user.id(), now));
        audit.ownAction(user, AuditAction.USER_REGISTERED);
        if (mailDelivery.isBypassed()) {
            return;
        }
        String token = oneTimeTokens.issue(user.id(), TokenPurpose.EMAIL_VERIFICATION, now);
        mailer.sendEmailVerification(emailIdentity.encryptedValue().value(), user.displayName(), token);
    }

    /** Adresse déjà inscrite : on renvoie le lien si elle n'est pas vérifiée, sinon on prévient le titulaire. */
    private void warnExistingAccount(UserAccount existing, Instant now) {
        String email = existing.email().orElseThrow();
        if (existing.status() == AccountStatus.PENDING_VERIFICATION) {
            String token = oneTimeTokens.issue(existing.id(), TokenPurpose.EMAIL_VERIFICATION, now);
            mailer.sendEmailVerification(email, existing.displayName(), token);
        } else {
            mailer.sendRegistrationAttemptNotice(email, existing.displayName());
        }
    }

    @Transactional
    public void verifyEmail(String rawToken) {
        Instant now = clock.instant();
        UUID userId = oneTimeTokens
                .consume(rawToken, TokenPurpose.EMAIL_VERIFICATION, now)
                .userId();
        UserAccount user = accounts.findById(userId).orElseThrow(IdentityErrors::invalidToken);
        user.verifyEmail(now);
        audit.ownAction(user, AuditAction.EMAIL_VERIFIED);
    }

    /** Renvoie le lien de vérification ; sans effet (et sans le dire) si l'adresse est inconnue ou déjà vérifiée. */
    @Transactional
    public void resendVerification(String email) {
        Instant now = clock.instant();
        accounts.findByEmailLookup(emailFingerprint.of(EmailIdentity.normalize(email)))
                .filter(user -> user.status() == AccountStatus.PENDING_VERIFICATION)
                .ifPresent(user -> {
                    String token = oneTimeTokens.issue(user.id(), TokenPurpose.EMAIL_VERIFICATION, now);
                    mailer.sendEmailVerification(user.email().orElseThrow(), user.displayName(), token);
                });
    }
}

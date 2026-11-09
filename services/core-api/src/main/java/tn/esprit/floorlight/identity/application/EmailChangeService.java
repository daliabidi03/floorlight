package tn.esprit.floorlight.identity.application;

import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.EmailFingerprint;
import tn.esprit.floorlight.identity.domain.EmailIdentity;
import tn.esprit.floorlight.identity.domain.ExternalIdentityLink;
import tn.esprit.floorlight.identity.domain.IdentityMailer;
import tn.esprit.floorlight.identity.domain.PasswordHasher;
import tn.esprit.floorlight.identity.domain.TokenPurpose;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;
import tn.esprit.floorlight.shared.AuditAction;

/**
 * Le changement d'adresse (EXT-52) : la nouvelle adresse reçoit un lien de confirmation, l'ancienne
 * un avis ; le changement n'a lieu qu'après le clic. Le mot de passe actuel est exigé, pour qu'une
 * session volée ne suffise pas à détourner le compte.
 */
@Service
public class EmailChangeService {

    private final UserAccounts accounts;
    private final PasswordHasher passwordHasher;
    private final EmailFingerprint emailFingerprint;
    private final OneTimeTokens oneTimeTokens;
    private final IdentityMailer mailer;
    private final IdentityAudit audit;
    private final Clock clock;

    EmailChangeService(
            UserAccounts accounts,
            PasswordHasher passwordHasher,
            EmailFingerprint emailFingerprint,
            OneTimeTokens oneTimeTokens,
            IdentityMailer mailer,
            IdentityAudit audit,
            Clock clock) {
        this.accounts = accounts;
        this.passwordHasher = passwordHasher;
        this.emailFingerprint = emailFingerprint;
        this.oneTimeTokens = oneTimeTokens;
        this.mailer = mailer;
        this.audit = audit;
        this.clock = clock;
    }

    @Transactional
    public void request(UUID userId, String newEmail, String currentPassword) {
        Instant now = clock.instant();
        UserAccount user = accounts.findByIdForUpdate(userId).orElseThrow(IdentityErrors::userNotFound);
        boolean isPasswordCorrect = user.passwordHash()
                .map(hash -> passwordHasher.matches(currentPassword == null ? "" : currentPassword, hash))
                .orElse(false);
        if (!isPasswordCorrect) {
            throw IdentityErrors.wrongPassword();
        }
        EmailIdentity target = EmailIdentity.of(newEmail, emailFingerprint);
        if (target.lookup().equals(user.emailLookup())) {
            throw IdentityErrors.sameEmail();
        }
        // Une adresse déjà prise ne se dit pas : la demande semble réussir, rien n'est envoyé à cette
        // adresse, et le titulaire de l'autre compte n'apprend rien (anti-énumération)
        if (accounts.findByEmailLookup(target.lookup()).isPresent()) {
            audit.ownAction(user, AuditAction.EMAIL_CHANGE_REQUESTED, Map.of("outcome", "ADDRESS_TAKEN"));
            return;
        }
        user.requestEmailChange(target, now);
        String token = oneTimeTokens.issue(user.id(), TokenPurpose.EMAIL_CHANGE, now);
        mailer.sendEmailChangeConfirmation(target.encryptedValue().value(), user.displayName(), token);
        user.email()
                .ifPresent(old -> mailer.sendEmailChangeNotice(
                        old,
                        user.displayName(),
                        ExternalIdentityLink.hintOf(target.encryptedValue().value())));
        audit.ownAction(user, AuditAction.EMAIL_CHANGE_REQUESTED);
    }

    @Transactional
    public void confirm(String rawToken) {
        Instant now = clock.instant();
        UUID userId =
                oneTimeTokens.consume(rawToken, TokenPurpose.EMAIL_CHANGE, now).userId();
        UserAccount user = accounts.findByIdForUpdate(userId).orElseThrow(IdentityErrors::invalidToken);
        String pendingLookup = user.pendingEmailLookup().orElseThrow(IdentityErrors::invalidToken);
        if (accounts.findByEmailLookup(pendingLookup).isPresent()) {
            throw IdentityErrors.invalidToken();
        }
        user.confirmEmailChange(now);
        audit.ownAction(user, AuditAction.EMAIL_CHANGED);
    }
}

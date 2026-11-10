package tn.esprit.floorlight.identity.application;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.OptionalLong;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.SecurityNotice;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.Base32;
import tn.esprit.floorlight.identity.domain.IdentityMailer;
import tn.esprit.floorlight.identity.domain.PasswordHasher;
import tn.esprit.floorlight.identity.domain.Totp;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.shared.SensitiveText;

/**
 * Activation et désactivation de la double authentification (SEC-01). L'activation se fait en deux
 * temps : un secret est proposé (QR code), puis confirmé par un premier code valide, ce qui prouve
 * que le téléphone est bien configuré.
 */
@Service
public class TotpEnrollmentService {

    private final UserAccounts accounts;
    private final PasswordHasher passwordHasher;
    private final SecondFactor secondFactor;
    private final IdentityAudit audit;
    private final IdentityMailer mailer;
    private final IdentityNotices notices;
    private final IdentityProperties properties;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    TotpEnrollmentService(
            UserAccounts accounts,
            PasswordHasher passwordHasher,
            SecondFactor secondFactor,
            IdentityAudit audit,
            IdentityMailer mailer,
            IdentityNotices notices,
            IdentityProperties properties,
            Clock clock) {
        this.accounts = accounts;
        this.passwordHasher = passwordHasher;
        this.secondFactor = secondFactor;
        this.audit = audit;
        this.mailer = mailer;
        this.notices = notices;
        this.properties = properties;
        this.clock = clock;
    }

    /** Secret proposé et adresse otpauth:// à afficher en QR code. */
    public record TotpSetup(String base32Secret, String provisioningUri) {}

    @Transactional
    public TotpSetup startEnrollment(UUID userId) {
        UserAccount user = activeUser(userId);
        if (user.isTotpEnabled()) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION, "TOTP_ALREADY_ENABLED", "La double authentification est déjà active.");
        }
        String base32Secret = Base32.encode(Totp.newSecret(random));
        user.startTotpEnrollment(new SensitiveText(base32Secret), clock.instant());
        String uri = Totp.provisioningUri(properties.totpIssuer(), user.displayName(), base32Secret);
        return new TotpSetup(base32Secret.replace("=", ""), uri);
    }

    @Transactional
    public void confirmEnrollment(UUID userId, String code) {
        Instant now = clock.instant();
        UserAccount user = activeUser(userId);
        SensitiveText pending = user.pendingTotpSecret().orElseThrow(IdentityErrors::wrongTotpCode);
        OptionalLong timeStep = Totp.matchingTimeStep(Base32.decode(pending.value()), code, now);
        if (timeStep.isEmpty()) {
            throw IdentityErrors.wrongTotpCode();
        }
        user.confirmTotpEnrollment(timeStep.getAsLong(), now);
        audit.ownAction(user, AuditAction.TOTP_ENABLED);
        user.email().ifPresent(email -> mailer.sendTotpChangedAlert(email, user.displayName(), true));
        notices.security(user.id(), SecurityNotice.Kind.TOTP_ENABLED, null, now);
    }

    /** Désactivation : mot de passe et code actuels exigés, pour qu'une session volée ne suffise pas. */
    @Transactional
    public void disable(UUID userId, String password, String code) {
        Instant now = clock.instant();
        UserAccount user = activeUser(userId);
        boolean isPasswordCorrect = user.passwordHash()
                .map(hash -> passwordHasher.matches(password == null ? "" : password, hash))
                .orElse(false);
        if (!isPasswordCorrect) {
            throw IdentityErrors.wrongPassword();
        }
        if (!secondFactor.accepts(user, code, now)) {
            throw IdentityErrors.wrongTotpCode();
        }
        user.disableTotp(now);
        audit.ownAction(user, AuditAction.TOTP_DISABLED);
        user.email().ifPresent(email -> mailer.sendTotpChangedAlert(email, user.displayName(), false));
        notices.security(user.id(), SecurityNotice.Kind.TOTP_DISABLED, null, now);
    }

    private UserAccount activeUser(UUID userId) {
        return accounts.findById(userId)
                .filter(user -> user.status() == AccountStatus.ACTIVE)
                .orElseThrow(IdentityErrors::userNotFound);
    }
}

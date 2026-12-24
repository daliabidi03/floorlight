package tn.esprit.floorlight.identity.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.EmailFingerprint;
import tn.esprit.floorlight.identity.domain.EmailIdentity;
import tn.esprit.floorlight.identity.domain.IdentityMailer;
import tn.esprit.floorlight.identity.domain.PasswordHasher;
import tn.esprit.floorlight.identity.domain.PasswordPolicy;
import tn.esprit.floorlight.identity.domain.Role;
import tn.esprit.floorlight.identity.domain.RoleCatalog;
import tn.esprit.floorlight.identity.domain.TokenPurpose;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;
import tn.esprit.floorlight.identity.domain.UserPreferences;
import tn.esprit.floorlight.identity.domain.UserPreferencesStore;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Comptes collaborateurs (CTX-01) : un administrateur invite, le collaborateur choisit son mot de
 * passe depuis le lien reçu (valable 72 heures). Son e-mail est ainsi vérifié du même coup.
 */
@Service
public class InvitationService {

    private final UserAccounts accounts;
    private final UserPreferencesStore preferencesStore;
    private final RoleCatalog roleCatalog;
    private final PasswordHasher passwordHasher;
    private final EmailFingerprint emailFingerprint;
    private final IdentityMailer mailer;
    private final OneTimeTokens oneTimeTokens;
    private final IdentityAudit audit;
    private final Clock clock;
    private final MailDelivery mailDelivery;

    InvitationService(
            UserAccounts accounts,
            UserPreferencesStore preferencesStore,
            RoleCatalog roleCatalog,
            PasswordHasher passwordHasher,
            EmailFingerprint emailFingerprint,
            IdentityMailer mailer,
            OneTimeTokens oneTimeTokens,
            IdentityAudit audit,
            Clock clock,
            MailDelivery mailDelivery) {
        this.accounts = accounts;
        this.preferencesStore = preferencesStore;
        this.roleCatalog = roleCatalog;
        this.passwordHasher = passwordHasher;
        this.emailFingerprint = emailFingerprint;
        this.mailer = mailer;
        this.oneTimeTokens = oneTimeTokens;
        this.audit = audit;
        this.clock = clock;
        this.mailDelivery = mailDelivery;
    }

    /** Le compte invité et, seulement sur un site sans messagerie, le lien à lui remettre. */
    public record Invited(AccountView account, String link) {}

    @Transactional
    public Invited invite(Actor admin, String email, String displayName, Set<Role> roles) {
        Instant now = clock.instant();
        EmailIdentity emailIdentity = EmailIdentity.of(email, emailFingerprint);
        if (accounts.findByEmailLookup(emailIdentity.lookup()).isPresent()) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION, "EMAIL_ALREADY_USED", "Un compte existe déjà avec cette adresse e-mail.");
        }
        UserAccount user =
                UserAccount.inviteCollaborator(UUID.randomUUID(), emailIdentity, displayName, roles, admin.id(), now);
        accounts.save(user);
        preferencesStore.save(UserPreferences.defaultsFor(user.id(), now));
        String link = sendInvitation(user, now);
        audit.adminAction(admin, user, AuditAction.USER_INVITED, Map.of("roles", rolesText(user.roles())));
        return new Invited(new AccountView(user, roleCatalog.permissionsOf(user.roles())), link);
    }

    @Transactional
    public String resendInvitation(Actor admin, UUID userId) {
        UserAccount user = accounts.findById(userId).orElseThrow(IdentityErrors::userNotFound);
        if (user.status() != AccountStatus.INVITED) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION, "NOT_INVITED", "Ce compte n'attend plus d'invitation : il est déjà activé.");
        }
        String link = sendInvitation(user, clock.instant());
        audit.adminAction(admin, user, AuditAction.USER_INVITED, Map.of("resent", "true"));
        return link;
    }

    private String sendInvitation(UserAccount user, Instant now) {
        String token = oneTimeTokens.issue(user.id(), TokenPurpose.INVITATION, now);
        mailer.sendInvitation(user.email().orElseThrow(), user.displayName(), token);
        return mailDelivery.isBypassed() ? mailer.invitationLink(token) : null;
    }

    @Transactional
    public void accept(String rawToken, String password) {
        Instant now = clock.instant();
        UserAccount user = accounts.findById(oneTimeTokens
                        .consume(rawToken, TokenPurpose.INVITATION, now)
                        .userId())
                .orElseThrow(IdentityErrors::invalidToken);
        List<String> violations =
                PasswordPolicy.violations(password, user.email().orElse(null), user.displayName());
        if (!violations.isEmpty()) {
            throw IdentityErrors.passwordPolicy(violations);
        }
        user.acceptInvitation(passwordHasher.hash(password), now);
        audit.ownAction(user, AuditAction.INVITATION_ACCEPTED);
    }

    static String rolesText(Set<Role> roles) {
        return roles.stream().map(Role::name).sorted().collect(Collectors.joining(","));
    }
}

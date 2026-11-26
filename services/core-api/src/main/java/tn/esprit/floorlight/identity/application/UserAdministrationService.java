package tn.esprit.floorlight.identity.application;

import java.time.Clock;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.AdministratorContinuity;
import tn.esprit.floorlight.identity.domain.EmailFingerprint;
import tn.esprit.floorlight.identity.domain.EmailIdentity;
import tn.esprit.floorlight.identity.domain.IdentityMailer;
import tn.esprit.floorlight.identity.domain.Permission;
import tn.esprit.floorlight.identity.domain.PermissionCatalog;
import tn.esprit.floorlight.identity.domain.Role;
import tn.esprit.floorlight.identity.domain.RoleCatalog;
import tn.esprit.floorlight.identity.domain.RoleDefinition;
import tn.esprit.floorlight.identity.domain.TokenPurpose;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;
import tn.esprit.floorlight.identity.domain.UserSearchCriteria;
import tn.esprit.floorlight.identity.domain.UserSearchResult;
import tn.esprit.floorlight.identity.domain.UserSort;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Écran « Utilisateurs et rôles » (ADM-01, SEC-02, EXT-27) : recherche, pseudonyme, rôles, activation,
 * déverrouillage, réinitialisation du mot de passe et de la 2FA, fermeture des sessions, suppression.
 * Chaque modification est inscrite au journal d'audit ; la plateforme garde toujours un
 * administrateur actif (ADR-044).
 */
@Service
public class UserAdministrationService {

    public static final int MAX_PAGE_SIZE = 100;
    /** Un export garde une taille raisonnable pour un tableur et pour la mémoire du service. */
    public static final int MAX_EXPORTED_USERS = 10_000;

    private final UserAccounts accounts;
    private final RoleCatalog roleCatalog;
    private final PermissionCatalog permissionCatalog;
    private final EmailFingerprint emailFingerprint;
    private final SessionService sessions;
    private final OneTimeTokens oneTimeTokens;
    private final IdentityMailer mailer;
    private final AccountErasure erasure;
    private final IdentityAudit audit;
    private final Clock clock;

    UserAdministrationService(
            UserAccounts accounts,
            RoleCatalog roleCatalog,
            PermissionCatalog permissionCatalog,
            EmailFingerprint emailFingerprint,
            SessionService sessions,
            OneTimeTokens oneTimeTokens,
            IdentityMailer mailer,
            AccountErasure erasure,
            IdentityAudit audit,
            Clock clock) {
        this.accounts = accounts;
        this.roleCatalog = roleCatalog;
        this.permissionCatalog = permissionCatalog;
        this.emailFingerprint = emailFingerprint;
        this.sessions = sessions;
        this.oneTimeTokens = oneTimeTokens;
        this.mailer = mailer;
        this.erasure = erasure;
        this.audit = audit;
        this.clock = clock;
    }

    /**
     * Recherche : un texte qui contient « @ » est cherché comme e-mail exact (les e-mails sont chiffrés,
     * on compare leurs empreintes) ; sinon comme partie du pseudonyme.
     */
    @Transactional(readOnly = true)
    public UserPage search(UserFilters filters, UserSort sort, int page, int size) {
        int boundedSize = Math.clamp(size, 1, MAX_PAGE_SIZE);
        int boundedPage = Math.max(page, 0);
        UserSearchResult result = accounts.search(criteriaOf(filters), sort, boundedPage, boundedSize);
        List<AccountView> users = result.users().stream().map(this::view).toList();
        return new UserPage(users, boundedPage, boundedSize, result.totalCount());
    }

    /** Un export : les comptes qui passent les filtres, et combien en tout (au-delà de la limite). */
    public record UserExport(List<AccountView> users, long totalCount) {}

    /**
     * Export CSV de la liste filtrée (ADR-022 D11), {@value #MAX_EXPORTED_USERS} comptes au plus.
     * Il contient des adresses e-mail : il est inscrit au journal d'audit, avec ses filtres et son
     * nombre de lignes.
     */
    @Transactional
    public UserExport export(Actor admin, UserFilters filters, UserSort sort) {
        UserSearchResult result = accounts.search(criteriaOf(filters), sort, 0, MAX_EXPORTED_USERS);
        List<AccountView> users = result.users().stream().map(this::view).toList();
        Map<String, String> details = new LinkedHashMap<>(filters.describedForAudit());
        details.put("rows", String.valueOf(users.size()));
        details.put("total", String.valueOf(result.totalCount()));
        audit.adminExport(admin, AuditAction.USERS_EXPORTED, details);
        return new UserExport(users, result.totalCount());
    }

    private UserSearchCriteria criteriaOf(UserFilters filters) {
        String text = filters.query() == null || filters.query().isBlank()
                ? null
                : filters.query().strip();
        boolean isEmailQuery = text != null && text.contains("@");
        return new UserSearchCriteria(
                isEmailQuery ? null : text,
                isEmailQuery ? emailFingerprint.of(EmailIdentity.normalize(text)) : null,
                filters.accountType(),
                filters.role(),
                filters.status());
    }

    @Transactional(readOnly = true)
    public AccountView details(UUID userId) {
        return view(find(userId));
    }

    @Transactional
    public AccountView changeRoles(Actor admin, UUID userId, Set<Role> roles) {
        UserAccount user = find(userId);
        String before = InvitationService.rolesText(user.roles());
        if (!roles.contains(Role.ADMIN)) {
            requireAnotherActiveAdministrator(admin, user);
        }
        user.replaceRoles(roles, admin.id(), clock.instant());
        audit.adminAction(
                admin,
                user,
                AuditAction.ROLES_CHANGED,
                Map.of("before", before, "after", InvitationService.rolesText(user.roles())));
        return view(user);
    }

    /** Désactiver ferme aussi toutes les sessions ouvertes du compte. */
    @Transactional
    public AccountView changeStatus(Actor admin, UUID userId, AccountStatus status) {
        Instant now = clock.instant();
        UserAccount user = find(userId);
        String before = user.status().name();
        if (status == AccountStatus.DISABLED) {
            requireAnotherActiveAdministrator(admin, user);
        }
        user.changeStatus(status, admin.id(), now);
        if (status == AccountStatus.DISABLED) {
            sessions.revokeAll(user.id(), now);
        }
        audit.adminAction(
                admin, user, AuditAction.USER_STATUS_CHANGED, Map.of("before", before, "after", status.name()));
        return view(user);
    }

    @Transactional
    public AccountView unlock(Actor admin, UUID userId) {
        UserAccount user = find(userId);
        user.unlock(clock.instant());
        audit.adminAction(admin, user, AuditAction.USER_UNLOCKED, Map.of());
        return view(user);
    }

    /** Pour un utilisateur qui a perdu son téléphone : il pourra réactiver la 2FA depuis son profil. */
    @Transactional
    public AccountView resetTotp(Actor admin, UUID userId) {
        UserAccount user = find(userId);
        user.disableTotp(clock.instant());
        audit.adminAction(admin, user, AuditAction.TOTP_RESET_BY_ADMIN, Map.of());
        return view(user);
    }

    /** Le pseudonyme seulement : l'e-mail est l'identité de connexion (ADR-044 D2). */
    @Transactional
    public AccountView rename(Actor admin, UUID userId, String displayName) {
        UserAccount user = find(userId);
        user.rename(displayName, clock.instant());
        // Ni l'ancien ni le nouveau pseudonyme au journal : il survit à la suppression (SEC-05)
        audit.adminAction(admin, user, AuditAction.USER_RENAMED, Map.of());
        return view(user);
    }

    /**
     * Envoie à l'adresse du compte le lien de « Mot de passe oublié » (ADR-044 D5) : l'administrateur
     * ne voit ni ne choisit jamais de mot de passe.
     */
    @Transactional
    public void sendPasswordReset(Actor admin, UUID userId) {
        Instant now = clock.instant();
        UserAccount user = find(userId);
        if (user.status() != AccountStatus.ACTIVE) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "PASSWORD_RESET_NOT_ALLOWED",
                    "Seul un compte actif reçoit un lien de réinitialisation ; un compte invité reçoit son invitation.");
        }
        String token = oneTimeTokens.issue(user.id(), TokenPurpose.PASSWORD_RESET, now);
        mailer.sendPasswordReset(user.email().orElseThrow(), user.displayName(), token);
        audit.adminAction(admin, user, AuditAction.PASSWORD_RESET_SENT_BY_ADMIN, Map.of());
    }

    /** Déconnecte le compte de tous ses appareils : ses jetons de rafraîchissement sont révoqués. */
    @Transactional
    public void revokeSessions(Actor admin, UUID userId) {
        UserAccount user = find(userId);
        requireOtherThanSelf(
                admin,
                user,
                "CANNOT_REVOKE_OWN_SESSIONS_HERE",
                "Pour fermer vos propres sessions, déconnectez-vous ou changez votre mot de passe dans Profil.");
        sessions.revokeAll(user.id(), clock.instant());
        audit.adminAction(admin, user, AuditAction.SESSIONS_REVOKED_BY_ADMIN, Map.of());
    }

    /**
     * Supprime un compte (SEC-05, ADR-044 D1) : mêmes effacements que la suppression par son
     * titulaire. L'administrateur confirme en recopiant l'e-mail du compte (son pseudonyme si l'e-mail
     * n'existe plus) ; le serveur le vérifie.
     */
    @Transactional
    public void delete(Actor admin, UUID userId, String confirmation) {
        Instant now = clock.instant();
        UserAccount user = find(userId);
        requireOtherThanSelf(
                admin,
                user,
                "CANNOT_DELETE_SELF_HERE",
                "Pour supprimer votre propre compte, passez par Profil : votre mot de passe y est demandé.");
        if (!isConfirmedBy(user, confirmation)) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST,
                    "DELETION_NOT_CONFIRMED",
                    "Recopiez exactement l'adresse e-mail du compte pour confirmer sa suppression.");
        }
        requireAnotherActiveAdministrator(admin, user);
        audit.adminAction(admin, user, AuditAction.USER_DELETED_BY_ADMIN, Map.of());
        erasure.erase(user, now);
    }

    /** Les nouveaux inscrits comptés sur cette fenêtre (tableau de bord de l'administration, EXT-127). */
    public static final int NEW_ACCOUNTS_WINDOW_DAYS = 7;

    /**
     * Les comptes en un coup d'œil (EXT-127) : les comptes actifs de chaque rôle, et ceux créés
     * pendant les {@link #NEW_ACCOUNTS_WINDOW_DAYS} derniers jours.
     */
    public record AccountsSummary(Map<Role, Long> activeByRole, long createdRecently) {}

    @Transactional(readOnly = true)
    public AccountsSummary summary() {
        Map<Role, Long> byRole = new LinkedHashMap<>();
        for (Role role : Role.values()) {
            byRole.put(role, accounts.countActiveWithRole(role));
        }
        Instant since = clock.instant().minus(java.time.Duration.ofDays(NEW_ACCOUNTS_WINDOW_DAYS));
        return new AccountsSummary(byRole, accounts.countCreatedSince(since));
    }

    /**
     * L'aperçu d'un rôle par l'administration (EXT-127) : sa définition (menu et tableau de bord se
     * déduisent de ses permissions), en lecture seule, sans prendre l'identité d'aucun compte.
     * Chaque ouverture est inscrite au journal d'audit chaîné.
     */
    @Transactional
    public RoleDefinition openRolePreview(Actor admin, Role role) {
        RoleDefinition definition = roleCatalog.findAll().stream()
                .filter(candidate -> candidate.role() == role)
                .findFirst()
                .orElseThrow(() -> new BusinessException(Kind.NOT_FOUND, "ROLE_NOT_FOUND", "Ce rôle n'existe pas."));
        audit.rolePreview(admin, role);
        return definition;
    }

    @Transactional(readOnly = true)
    public List<RoleDefinition> roles() {
        return roleCatalog.findAll();
    }

    @Transactional(readOnly = true)
    public List<Permission> permissions() {
        return permissionCatalog.findAll();
    }

    /** Sur lui-même, l'administrateur passe par Profil (ADR-044 D3). */
    private static void requireOtherThanSelf(Actor admin, UserAccount user, String code, String message) {
        if (user.id().equals(admin.id())) {
            throw new BusinessException(Kind.RULE_VIOLATION, code, message);
        }
    }

    /**
     * La plateforme garde un administrateur actif (ADR-044 D3). Sur soi-même, la règle plus précise du
     * compte répond d'abord (« vous ne pouvez pas vous désactiver »).
     */
    private void requireAnotherActiveAdministrator(Actor admin, UserAccount user) {
        if (!user.id().equals(admin.id())) {
            AdministratorContinuity.requireAnotherActiveAdministrator(user, accounts.countActiveWithRole(Role.ADMIN));
        }
    }

    private static boolean isConfirmedBy(UserAccount user, String confirmation) {
        String typed = confirmation == null ? "" : confirmation.strip();
        return user.email()
                .map(email -> EmailIdentity.normalize(email).equals(EmailIdentity.normalize(typed)))
                .orElse(user.displayName().equals(typed));
    }

    private UserAccount find(UUID userId) {
        return accounts.findById(userId)
                .filter(user -> user.status() != AccountStatus.DELETED)
                .orElseThrow(IdentityErrors::userNotFound);
    }

    private AccountView view(UserAccount user) {
        return new AccountView(user, roleCatalog.permissionsOf(user.roles()));
    }
}

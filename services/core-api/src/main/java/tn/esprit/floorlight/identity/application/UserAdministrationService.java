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
import tn.esprit.floorlight.identity.domain.EmailFingerprint;
import tn.esprit.floorlight.identity.domain.EmailIdentity;
import tn.esprit.floorlight.identity.domain.Permission;
import tn.esprit.floorlight.identity.domain.PermissionCatalog;
import tn.esprit.floorlight.identity.domain.Role;
import tn.esprit.floorlight.identity.domain.RoleCatalog;
import tn.esprit.floorlight.identity.domain.RoleDefinition;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;
import tn.esprit.floorlight.identity.domain.UserSearchCriteria;
import tn.esprit.floorlight.identity.domain.UserSearchResult;
import tn.esprit.floorlight.identity.domain.UserSort;
import tn.esprit.floorlight.shared.AuditAction;

/**
 * Écran « Utilisateurs & rôles » (ADM-01, SEC-02) : recherche, rôles, activation, déverrouillage,
 * réinitialisation de la 2FA. Chaque modification est inscrite au journal d'audit.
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
    private final IdentityAudit audit;
    private final Clock clock;

    UserAdministrationService(
            UserAccounts accounts,
            RoleCatalog roleCatalog,
            PermissionCatalog permissionCatalog,
            EmailFingerprint emailFingerprint,
            SessionService sessions,
            IdentityAudit audit,
            Clock clock) {
        this.accounts = accounts;
        this.roleCatalog = roleCatalog;
        this.permissionCatalog = permissionCatalog;
        this.emailFingerprint = emailFingerprint;
        this.sessions = sessions;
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

    @Transactional(readOnly = true)
    public List<RoleDefinition> roles() {
        return roleCatalog.findAll();
    }

    @Transactional(readOnly = true)
    public List<Permission> permissions() {
        return permissionCatalog.findAll();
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

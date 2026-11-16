package tn.esprit.floorlight.identity.application;

import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.PasswordHasher;
import tn.esprit.floorlight.identity.domain.PasswordPolicy;
import tn.esprit.floorlight.identity.domain.Permission;
import tn.esprit.floorlight.identity.domain.PermissionCatalog;
import tn.esprit.floorlight.identity.domain.Role;
import tn.esprit.floorlight.identity.domain.RoleCatalog;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;
import tn.esprit.floorlight.identity.domain.UserPreferences;
import tn.esprit.floorlight.identity.domain.UserPreferences.ReferenceCurrency;
import tn.esprit.floorlight.identity.domain.UserPreferencesStore;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.shared.PersonalDataSection;

/**
 * Profil de l'utilisateur connecté : pseudonyme, mot de passe, préférences (EXT-08), export et
 * suppression de ses données (SEC-05).
 */
@Service
public class ProfileService {

    private final UserAccounts accounts;
    private final UserPreferencesStore preferencesStore;
    private final RoleCatalog roleCatalog;
    private final PermissionCatalog permissionCatalog;
    private final PasswordHasher passwordHasher;
    private final SecondFactor secondFactor;
    private final SessionService sessions;
    private final AccountErasure erasure;
    private final List<PersonalDataSection> personalDataSections;
    private final IdentityAudit audit;
    private final Clock clock;

    ProfileService(
            UserAccounts accounts,
            UserPreferencesStore preferencesStore,
            RoleCatalog roleCatalog,
            PermissionCatalog permissionCatalog,
            PasswordHasher passwordHasher,
            SecondFactor secondFactor,
            SessionService sessions,
            AccountErasure erasure,
            List<PersonalDataSection> personalDataSections,
            IdentityAudit audit,
            Clock clock) {
        this.accounts = accounts;
        this.preferencesStore = preferencesStore;
        this.roleCatalog = roleCatalog;
        this.permissionCatalog = permissionCatalog;
        this.passwordHasher = passwordHasher;
        this.secondFactor = secondFactor;
        this.sessions = sessions;
        this.erasure = erasure;
        this.personalDataSections = personalDataSections;
        this.audit = audit;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public AccountView profile(UUID userId) {
        UserAccount user = activeUser(userId);
        return new AccountView(user, roleCatalog.permissionsOf(user.roles()));
    }

    /** « Mes droits » (EXT-125) : mes permissions effectives, chacune avec sa description en français. */
    @Transactional(readOnly = true)
    public List<Permission> myPermissions(UUID userId) {
        Set<String> mine = profile(userId).permissions();
        return permissionCatalog.findAll().stream()
                .filter(permission -> mine.contains(permission.code()))
                .sorted(Comparator.comparing(Permission::code))
                .toList();
    }

    @Transactional
    public AccountView rename(UUID userId, String displayName) {
        UserAccount user = activeUser(userId);
        user.rename(displayName, clock.instant());
        audit.ownAction(user, AuditAction.PROFILE_UPDATED);
        return new AccountView(user, roleCatalog.permissionsOf(user.roles()));
    }

    /**
     * Change le mot de passe : toutes les sessions sont fermées, puis une nouvelle session est ouverte
     * pour l'appareil qui a fait le changement.
     */
    @Transactional
    public SessionTokens changePassword(UUID userId, String currentPassword, String newPassword) {
        Instant now = clock.instant();
        UserAccount user = activeUser(userId);
        requireCorrectPassword(user, currentPassword);
        List<String> violations =
                PasswordPolicy.violations(newPassword, user.email().orElse(null), user.displayName());
        if (!violations.isEmpty()) {
            throw IdentityErrors.passwordPolicy(violations);
        }
        user.changePassword(passwordHasher.hash(newPassword), now);
        sessions.revokeAll(user.id(), now);
        audit.ownAction(user, AuditAction.PASSWORD_CHANGED);
        return sessions.open(user, now);
    }

    @Transactional
    public UserPreferences preferences(UUID userId) {
        activeUser(userId);
        return preferencesStore
                .findById(userId)
                .orElseGet(() -> preferencesStore.save(UserPreferences.defaultsFor(userId, clock.instant())));
    }

    @Transactional
    public UserPreferences updatePreferences(UUID userId, ReferenceCurrency referenceCurrency, String timezone) {
        UserPreferences preferences = preferences(userId);
        preferences.update(referenceCurrency, timezone, clock.instant());
        return preferences;
    }

    /** Toutes les données personnelles de l'utilisateur, section par section, prêtes pour un fichier JSON. */
    @Transactional
    public Map<String, Object> exportPersonalData(UUID userId) {
        UserAccount user = activeUser(userId);
        Map<String, Object> export = new LinkedHashMap<>();
        export.put("exportedAt", clock.instant().toString());
        personalDataSections.stream()
                .sorted(Comparator.comparing(PersonalDataSection::name))
                .forEach(section -> export.put(section.name(), section.exportFor(userId)));
        audit.ownAction(user, AuditAction.ACCOUNT_EXPORTED);
        return export;
    }

    /**
     * Supprime le compte (SEC-05) après confirmation par le mot de passe et, si elle est active, par la
     * double authentification. Le dernier administrateur actif ne peut pas supprimer son compte.
     */
    @Transactional
    public void deleteAccount(UUID userId, String password, String totpCode) {
        Instant now = clock.instant();
        UserAccount user = activeUser(userId);
        requireCorrectPassword(user, password);
        if (user.isTotpEnabled() && !secondFactor.accepts(user, totpCode, now)) {
            throw IdentityErrors.wrongTotpCode();
        }
        if (user.roles().contains(Role.ADMIN) && accounts.countActiveWithRole(Role.ADMIN) <= 1) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "LAST_ADMIN",
                    "Vous êtes le dernier administrateur actif : nommez-en un autre avant de supprimer votre compte.");
        }
        audit.ownAction(user, AuditAction.ACCOUNT_DELETED);
        erasure.erase(user, now);
    }

    private UserAccount activeUser(UUID userId) {
        return accounts.findById(userId)
                .filter(user -> user.status() == AccountStatus.ACTIVE)
                .orElseThrow(IdentityErrors::userNotFound);
    }

    private void requireCorrectPassword(UserAccount user, String password) {
        boolean isCorrect = user.passwordHash()
                .map(hash -> passwordHasher.matches(password == null ? "" : password, hash))
                .orElse(false);
        if (!isCorrect) {
            throw IdentityErrors.wrongPassword();
        }
    }
}

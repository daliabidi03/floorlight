package tn.esprit.floorlight.identity.domain;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.shared.SensitiveText;

/**
 * Compte utilisateur (SEC-01, SEC-05, CTX-01). Toutes les règles du compte sont ici : verrouillage,
 * vérification de l'e-mail, 2FA, rôles réservés aux collaborateurs, suppression des données.
 * L'e-mail et le secret 2FA sont des {@link SensitiveText} : chiffrés automatiquement en base.
 */
@Entity
@Table(name = "users")
public class UserAccount {

    public static final int MAX_DISPLAY_NAME_LENGTH = 40;
    public static final String DELETED_DISPLAY_NAME = "Compte supprimé";

    @Id
    private UUID id;

    @Column(name = "email_lookup")
    private String emailLookup;

    @Column(name = "email_encrypted")
    private SensitiveText email;

    /** Nouvelle adresse en attente de la confirmation reçue à cette adresse (EXT-52). */
    @Column(name = "pending_email_lookup")
    private String pendingEmailLookup;

    @Column(name = "pending_email_encrypted")
    private SensitiveText pendingEmail;

    @Column(name = "display_name")
    private String displayName;

    @Column(name = "password_hash")
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(name = "account_type")
    private AccountType accountType;

    @Enumerated(EnumType.STRING)
    private AccountStatus status;

    @Column(name = "failed_login_count")
    private int failedLoginCount;

    @Column(name = "locked_until")
    private Instant lockedUntil;

    @Column(name = "is_totp_enabled")
    private boolean isTotpEnabled;

    @Column(name = "totp_secret_encrypted")
    private SensitiveText totpSecret;

    @Column(name = "pending_totp_secret_encrypted")
    private SensitiveText pendingTotpSecret;

    @Column(name = "last_totp_time_step")
    private Long lastTotpTimeStep;

    @Column(name = "created_at")
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    @Column(name = "last_login_at")
    private Instant lastLoginAt;

    /** Client de démonstration (ADR-017) : jamais un vrai client, étiqueté « Démonstration ». */
    @Column(name = "is_demo")
    private boolean isDemo;

    /**
     * Compte d'un parcours automatique (AUD-28) : inscrit avec une adresse d'un domaine réservé aux
     * essais ; jamais compté parmi les « Clients réels » des statistiques.
     */
    @Column(name = "is_test_account")
    private boolean isTestAccount;

    @Column(name = "is_email_unconfirmed")
    private boolean isEmailUnconfirmed;

    /** Numéro du rejeu qui a créé ce client de démonstration ; aucun pour un vrai compte. */
    @Column(name = "demo_cohort")
    private Integer demoCohort;

    @Version
    private long version;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "user_roles", joinColumns = @JoinColumn(name = "user_id"))
    private Set<RoleGrant> roleGrants = new HashSet<>();

    /** Réservé à JPA. */
    protected UserAccount() {}

    private UserAccount(
            UUID id,
            EmailIdentity emailIdentity,
            String displayName,
            AccountType accountType,
            AccountStatus status,
            Instant now) {
        this.id = id;
        this.emailLookup = emailIdentity.lookup();
        this.email = emailIdentity.encryptedValue();
        this.displayName = requireValidDisplayName(displayName);
        this.accountType = accountType;
        this.status = status;
        this.createdAt = now;
        this.updatedAt = now;
    }

    /** Client qui s'inscrit lui-même : rôle TRADER, e-mail à vérifier (CTX-01). */
    public static UserAccount registerClient(
            UUID id, EmailIdentity emailIdentity, String displayName, String passwordHash, Instant now) {
        UserAccount account = new UserAccount(
                id, emailIdentity, displayName, AccountType.CLIENT, AccountStatus.PENDING_VERIFICATION, now);
        account.passwordHash = passwordHash;
        account.roleGrants.add(new RoleGrant(Role.TRADER, null, now));
        account.isTestAccount = emailIdentity.isReservedForTests();
        return account;
    }

    /** Collaborateur invité par un administrateur : il choisira son mot de passe depuis l'e-mail reçu. */
    public static UserAccount inviteCollaborator(
            UUID id, EmailIdentity emailIdentity, String displayName, Set<Role> roles, UUID invitedBy, Instant now) {
        UserAccount account =
                new UserAccount(id, emailIdentity, displayName, AccountType.COLLABORATOR, AccountStatus.INVITED, now);
        account.replaceRoles(roles, invitedBy, now);
        return account;
    }

    /** Compte de démonstration (task seed) : e-mail considéré comme vérifié. */
    public static UserAccount createVerified(
            UUID id,
            EmailIdentity emailIdentity,
            String displayName,
            AccountType accountType,
            Set<Role> roles,
            String passwordHash,
            Instant now) {
        UserAccount account = new UserAccount(id, emailIdentity, displayName, accountType, AccountStatus.ACTIVE, now);
        account.passwordHash = passwordHash;
        account.replaceRoles(roles, null, now);
        // Même règle qu'à l'inscription : une adresse réservée aux essais fait un compte d'essai (EXT-242)
        account.isTestAccount = emailIdentity.isReservedForTests();
        return account;
    }

    /**
     * Client de démonstration rejoué par {@code task seed:demo} (ADR-017) : rôle TRADER, e-mail du
     * domaine réservé {@code .test} considéré comme vérifié, créé à l'instant rejoué.
     */
    public static UserAccount createDemoClient(
            UUID id,
            EmailIdentity emailIdentity,
            String displayName,
            String passwordHash,
            int cohort,
            Instant createdAt) {
        UserAccount account = createVerified(
                id, emailIdentity, displayName, AccountType.CLIENT, Set.of(Role.TRADER), passwordHash, createdAt);
        account.isDemo = true;
        // Un client synthétique de démonstration n'est pas un compte d'essai, malgré son adresse
        // .test : les deux populations restent distinctes (contrainte users_test_is_not_demo)
        account.isTestAccount = false;
        account.demoCohort = cohort;
        return account;
    }

    private static String requireValidDisplayName(String displayName) {
        String trimmed = displayName == null ? "" : displayName.strip();
        if (trimmed.isEmpty() || trimmed.length() > MAX_DISPLAY_NAME_LENGTH) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST,
                    "DISPLAY_NAME_INVALID",
                    "Le pseudonyme doit contenir entre 1 et " + MAX_DISPLAY_NAME_LENGTH + " caractères.");
        }
        return trimmed;
    }

    // --- Connexion et verrouillage ------------------------------------------------------------

    public boolean isLocked(Instant now) {
        return lockedUntil != null && now.isBefore(lockedUntil);
    }

    /**
     * Enregistre un échec (mot de passe ou code 2FA). Renvoie {@code true} si cet échec vient de
     * verrouiller le compte.
     */
    public boolean registerFailedLogin(Instant now, LockoutPolicy policy) {
        failedLoginCount++;
        updatedAt = now;
        if (failedLoginCount >= policy.maxFailedAttempts()) {
            lockedUntil = now.plus(policy.lockDuration());
            failedLoginCount = 0;
            return true;
        }
        return false;
    }

    public void registerSuccessfulLogin(Instant now) {
        failedLoginCount = 0;
        lockedUntil = null;
        lastLoginAt = now;
        updatedAt = now;
    }

    public void unlock(Instant now) {
        failedLoginCount = 0;
        lockedUntil = null;
        updatedAt = now;
    }

    // --- Cycle de vie ---------------------------------------------------------------------------

    public void verifyEmail(Instant now) {
        if (status != AccountStatus.PENDING_VERIFICATION) {
            throw invalidToken();
        }
        status = AccountStatus.ACTIVE;
        updatedAt = now;
    }

    /** Site sans messagerie : le compte sert tout de suite, son adresse reste non confirmée. */
    public void activateWithoutEmailConfirmation(Instant now) {
        verifyEmail(now);
        isEmailUnconfirmed = true;
    }

    public boolean isEmailUnconfirmed() {
        return isEmailUnconfirmed;
    }

    public void acceptInvitation(String newPasswordHash, Instant now) {
        if (status != AccountStatus.INVITED) {
            throw invalidToken();
        }
        passwordHash = newPasswordHash;
        status = AccountStatus.ACTIVE;
        updatedAt = now;
    }

    private static BusinessException invalidToken() {
        return new BusinessException(
                Kind.INVALID_REQUEST, "TOKEN_INVALID", "Ce lien n'est plus valide : demandez-en un nouveau.");
    }

    public void changePassword(String newPasswordHash, Instant now) {
        passwordHash = newPasswordHash;
        unlock(now);
    }

    public void rename(String newDisplayName, Instant now) {
        displayName = requireValidDisplayName(newDisplayName);
        updatedAt = now;
    }

    /** Activer ou désactiver le compte (administration). Un administrateur ne se désactive pas lui-même. */
    public void changeStatus(AccountStatus newStatus, UUID changedBy, Instant now) {
        if (newStatus != AccountStatus.ACTIVE && newStatus != AccountStatus.DISABLED) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST, "STATUS_INVALID", "Seuls les statuts ACTIVE et DISABLED se choisissent.");
        }
        if (status == AccountStatus.DELETED
                || status == AccountStatus.INVITED
                || status == AccountStatus.PENDING_VERIFICATION) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "STATUS_CHANGE_NOT_ALLOWED",
                    "Le statut d'un compte supprimé, invité ou non vérifié ne peut pas être modifié.");
        }
        if (id.equals(changedBy) && newStatus == AccountStatus.DISABLED) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION, "CANNOT_DISABLE_SELF", "Vous ne pouvez pas désactiver votre propre compte.");
        }
        status = newStatus;
        updatedAt = now;
    }

    /**
     * Efface les données personnelles (SEC-05) : e-mail, pseudonyme, mot de passe, 2FA. L'identifiant
     * reste, sans rien qui permette de retrouver la personne, pour que le journal d'audit reste cohérent.
     */
    public void anonymize(Instant now) {
        emailLookup = null;
        email = null;
        pendingEmailLookup = null;
        pendingEmail = null;
        displayName = DELETED_DISPLAY_NAME;
        passwordHash = null;
        disableTotp(now);
        roleGrants.clear();
        status = AccountStatus.DELETED;
        updatedAt = now;
    }

    // --- Changement d'adresse (EXT-52) ----------------------------------------------------------

    /** La nouvelle adresse attend la confirmation reçue à cette adresse ; l'actuelle reste en place. */
    public void requestEmailChange(EmailIdentity newEmail, Instant now) {
        pendingEmailLookup = newEmail.lookup();
        pendingEmail = newEmail.encryptedValue();
        updatedAt = now;
    }

    /** La nouvelle adresse confirmée remplace l'ancienne. */
    public void confirmEmailChange(Instant now) {
        if (pendingEmailLookup == null || pendingEmail == null) {
            throw new IllegalStateException("Aucun changement d'adresse en attente");
        }
        emailLookup = pendingEmailLookup;
        email = pendingEmail;
        pendingEmailLookup = null;
        pendingEmail = null;
        updatedAt = now;
    }

    public Optional<String> pendingEmailLookup() {
        return Optional.ofNullable(pendingEmailLookup);
    }

    // --- Rôles ----------------------------------------------------------------------------------

    /**
     * Remplace les rôles (ADM-01). Règles : au moins un rôle ; ADMIN et INSTRUCTOR réservés aux
     * collaborateurs ; un administrateur ne se retire pas lui-même le rôle ADMIN.
     */
    public void replaceRoles(Set<Role> newRoles, UUID grantedBy, Instant now) {
        if (newRoles.isEmpty()) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION, "ROLES_REQUIRED", "Un compte doit avoir au moins un rôle.");
        }
        if (accountType == AccountType.CLIENT && newRoles.stream().anyMatch(Role::isReservedForCollaborators)) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "ROLE_RESERVED_FOR_COLLABORATORS",
                    "Les rôles Administrateur et Formateur sont réservés aux comptes collaborateurs.");
        }
        if (id.equals(grantedBy) && roles().contains(Role.ADMIN) && !newRoles.contains(Role.ADMIN)) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "CANNOT_REMOVE_OWN_ADMIN_ROLE",
                    "Vous ne pouvez pas vous retirer le rôle Administrateur.");
        }
        Set<Role> kept = EnumSet.copyOf(newRoles);
        roleGrants.removeIf(grant -> !kept.contains(grant.role()));
        Set<Role> alreadyGranted = roles();
        kept.stream()
                .filter(role -> !alreadyGranted.contains(role))
                .forEach(role -> roleGrants.add(new RoleGrant(role, grantedBy, now)));
        updatedAt = now;
    }

    public Set<Role> roles() {
        return roleGrants.stream()
                .map(RoleGrant::role)
                .collect(Collectors.toCollection(() -> EnumSet.noneOf(Role.class)));
    }

    public Set<String> roleCodes() {
        return roleGrants.stream().map(grant -> grant.role().name()).collect(Collectors.toUnmodifiableSet());
    }

    // --- Double authentification (TOTP) ---------------------------------------------------------

    /** Première étape de l'activation : le secret attend un premier code valide pour être confirmé. */
    public void startTotpEnrollment(SensitiveText base32Secret, Instant now) {
        pendingTotpSecret = base32Secret;
        updatedAt = now;
    }

    public Optional<SensitiveText> pendingTotpSecret() {
        return Optional.ofNullable(pendingTotpSecret);
    }

    public void confirmTotpEnrollment(long acceptedTimeStep, Instant now) {
        if (pendingTotpSecret == null) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "TOTP_SETUP_REQUIRED",
                    "Commencez par générer un secret de double authentification.");
        }
        totpSecret = pendingTotpSecret;
        pendingTotpSecret = null;
        isTotpEnabled = true;
        lastTotpTimeStep = acceptedTimeStep;
        updatedAt = now;
    }

    public void disableTotp(Instant now) {
        isTotpEnabled = false;
        totpSecret = null;
        pendingTotpSecret = null;
        lastTotpTimeStep = null;
        updatedAt = now;
    }

    /**
     * Accepte le pas de temps d'un code TOTP valide, sauf s'il a déjà servi : un code intercepté ne
     * peut pas être rejoué.
     */
    public boolean acceptTotpTimeStep(long timeStep) {
        if (lastTotpTimeStep != null && timeStep <= lastTotpTimeStep) {
            return false;
        }
        lastTotpTimeStep = timeStep;
        return true;
    }

    // --- Lecture ------------------------------------------------------------------------------

    public UUID id() {
        return id;
    }

    public String emailLookup() {
        return emailLookup;
    }

    /** E-mail en clair (déchiffré à la lecture) ; vide pour un compte supprimé. */
    public Optional<String> email() {
        return Optional.ofNullable(email).map(SensitiveText::value);
    }

    public String displayName() {
        return displayName;
    }

    public Optional<String> passwordHash() {
        return Optional.ofNullable(passwordHash);
    }

    public AccountType accountType() {
        return accountType;
    }

    public AccountStatus status() {
        return status;
    }

    public int failedLoginCount() {
        return failedLoginCount;
    }

    public Optional<Instant> lockedUntil() {
        return Optional.ofNullable(lockedUntil);
    }

    public boolean isDemo() {
        return isDemo;
    }

    public boolean isTestAccount() {
        return isTestAccount;
    }

    public boolean isTotpEnabled() {
        return isTotpEnabled;
    }

    public Optional<SensitiveText> totpSecret() {
        return Optional.ofNullable(totpSecret);
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Optional<Instant> lastLoginAt() {
        return Optional.ofNullable(lastLoginAt);
    }
}

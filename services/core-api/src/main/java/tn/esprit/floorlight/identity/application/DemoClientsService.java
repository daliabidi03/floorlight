package tn.esprit.floorlight.identity.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.DemoClients;
import tn.esprit.floorlight.identity.domain.AccessTokenIssuer;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.EmailFingerprint;
import tn.esprit.floorlight.identity.domain.EmailIdentity;
import tn.esprit.floorlight.identity.domain.PasswordHasher;
import tn.esprit.floorlight.identity.domain.PasswordPolicy;
import tn.esprit.floorlight.identity.domain.RoleCatalog;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;
import tn.esprit.floorlight.identity.domain.UserPreferences;
import tn.esprit.floorlight.identity.domain.UserPreferencesStore;

/**
 * Clients de démonstration (ADR-017). Seul le module de démonstration l'appelle, dans le processus
 * de rejeu de {@code task seed:demo} ; et il refuse de créer un client ailleurs qu'en
 * développement : ces comptes ne s'appliquent jamais en production.
 */
@Service
class DemoClientsService implements DemoClients {

    private static final String DEVELOPMENT = "development";

    private final UserAccounts accounts;
    private final UserPreferencesStore preferencesStore;
    private final EmailFingerprint emailFingerprint;
    private final AccessTokenIssuer accessTokenIssuer;
    private final RoleCatalog roleCatalog;
    private final SessionService sessions;
    private final Clock clock;
    private final PasswordHasher passwordHasher;
    private final String password;
    private final String environment;
    private String passwordHash;

    DemoClientsService(
            UserAccounts accounts,
            UserPreferencesStore preferencesStore,
            PasswordHasher passwordHasher,
            EmailFingerprint emailFingerprint,
            AccessTokenIssuer accessTokenIssuer,
            RoleCatalog roleCatalog,
            SessionService sessions,
            Clock clock,
            @Value("${floorlight.demo.accounts-password:}") String password,
            @Value("${floorlight.platform.environment:}") String environment) {
        this.accounts = accounts;
        this.preferencesStore = preferencesStore;
        this.passwordHasher = passwordHasher;
        this.emailFingerprint = emailFingerprint;
        this.accessTokenIssuer = accessTokenIssuer;
        this.roleCatalog = roleCatalog;
        this.sessions = sessions;
        this.clock = clock;
        this.password = password;
        this.environment = environment;
    }

    @Override
    @Transactional(readOnly = true)
    public int nextCohort() {
        return accounts.findLastDemoCohort() + 1;
    }

    @Override
    @Transactional
    public UUID create(int cohort, String email, String displayName) {
        UserAccount client = UserAccount.createDemoClient(
                UUID.randomUUID(),
                EmailIdentity.of(email, emailFingerprint),
                displayName,
                passwordHash(),
                cohort,
                clock.instant());
        accounts.save(client);
        preferencesStore.save(UserPreferences.defaultsFor(client.id(), clock.instant()));
        return client.id();
    }

    /** Un seul hachage pour tous : Argon2id coûte cher, 200 clients partagent le même mot de passe. */
    private synchronized String passwordHash() {
        if (!DEVELOPMENT.equals(environment)) {
            throw new IllegalStateException(
                    "Les clients de démonstration ne s'appliquent qu'en développement, pas en «" + environment + "»");
        }
        if (password == null || !PasswordPolicy.violations(password, null, null).isEmpty()) {
            throw new IllegalStateException(
                    "DEMO_ACCOUNTS_PASSWORD absent ou trop faible (12 caractères au moins, voir .env.example)");
        }
        if (passwordHash == null) {
            passwordHash = passwordHasher.hash(password);
        }
        return passwordHash;
    }

    @Override
    @Transactional(readOnly = true)
    public String accessToken(UUID clientId) {
        UserAccount client = demoClient(clientId);
        return accessTokenIssuer
                .issue(client.id(), client.roleCodes(), roleCatalog.permissionsOf(client.roles()), client.accountType())
                .value();
    }

    @Override
    @Transactional(readOnly = true)
    public List<UUID> active() {
        return accounts.findActiveDemoClientIds();
    }

    @Override
    @Transactional
    public void retire(UUID clientId) {
        UserAccount client = demoClient(clientId);
        Instant now = clock.instant();
        client.changeStatus(AccountStatus.DISABLED, null, now);
        sessions.revokeAll(client.id(), now);
    }

    private UserAccount demoClient(UUID clientId) {
        return accounts.findById(clientId)
                .filter(UserAccount::isDemo)
                .orElseThrow(() -> new IllegalArgumentException("Aucun client de démonstration " + clientId));
    }
}

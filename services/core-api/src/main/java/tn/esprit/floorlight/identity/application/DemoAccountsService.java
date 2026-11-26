package tn.esprit.floorlight.identity.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.AccountType;
import tn.esprit.floorlight.identity.domain.EmailFingerprint;
import tn.esprit.floorlight.identity.domain.EmailIdentity;
import tn.esprit.floorlight.identity.domain.PasswordHasher;
import tn.esprit.floorlight.identity.domain.PasswordPolicy;
import tn.esprit.floorlight.identity.domain.Role;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;
import tn.esprit.floorlight.identity.domain.UserPreferences;
import tn.esprit.floorlight.identity.domain.UserPreferencesStore;

/**
 * Comptes de démonstration, un par rôle (task seed, ADR-005 §7). Domaine {@code .test} réservé par
 * la RFC 2606 : aucun e-mail ne peut atteindre une vraie personne.
 */
@Service
public class DemoAccountsService {

    /** Un compte de démonstration à créer. */
    public record DemoAccount(String email, String displayName, AccountType accountType, Role role) {}

    public static final List<DemoAccount> DEMO_ACCOUNTS = List.of(
            new DemoAccount("admin@floorlight.test", "Admin (démo)", AccountType.COLLABORATOR, Role.ADMIN),
            new DemoAccount(
                    "instructeur@floorlight.test", "Formateur (démo)", AccountType.COLLABORATOR, Role.INSTRUCTOR),
            new DemoAccount("analyste@floorlight.test", "Analyste (démo)", AccountType.COLLABORATOR, Role.ANALYST),
            new DemoAccount("trader@floorlight.test", "Trader (démo)", AccountType.CLIENT, Role.TRADER),
            // Les clients de l'histoire de démonstration (infra/scripts/seed_story.py)
            new DemoAccount("debutant@floorlight.test", "Débutant (démo)", AccountType.CLIENT, Role.TRADER),
            new DemoAccount("concurrent1@floorlight.test", "Concurrent 1 (démo)", AccountType.CLIENT, Role.TRADER),
            new DemoAccount("concurrent2@floorlight.test", "Concurrent 2 (démo)", AccountType.CLIENT, Role.TRADER),
            new DemoAccount("concurrent3@floorlight.test", "Concurrent 3 (démo)", AccountType.CLIENT, Role.TRADER));

    /** Un compte créé par {@code task seed} (ADR-045) : ses exemples portent l'étiquette « Exemple ». */
    public static boolean isSeedAccount(String email) {
        return email != null
                && DEMO_ACCOUNTS.stream().anyMatch(demo -> demo.email().equals(email));
    }

    private final UserAccounts accounts;
    private final UserPreferencesStore preferencesStore;
    private final PasswordHasher passwordHasher;
    private final EmailFingerprint emailFingerprint;
    private final Clock clock;

    DemoAccountsService(
            UserAccounts accounts,
            UserPreferencesStore preferencesStore,
            PasswordHasher passwordHasher,
            EmailFingerprint emailFingerprint,
            Clock clock) {
        this.accounts = accounts;
        this.preferencesStore = preferencesStore;
        this.passwordHasher = passwordHasher;
        this.emailFingerprint = emailFingerprint;
        this.clock = clock;
    }

    /** Crée les comptes absents ; renvoie les e-mails des comptes créés (vide s'ils existaient tous). */
    @Transactional
    public List<String> createMissingDemoAccounts(String password) {
        if (password == null || !PasswordPolicy.violations(password, null, null).isEmpty()) {
            throw new IllegalStateException(
                    "DEMO_ACCOUNTS_PASSWORD absent ou trop faible (12 caractères au moins, voir .env.example)");
        }
        Instant now = clock.instant();
        String passwordHash = passwordHasher.hash(password);
        return DEMO_ACCOUNTS.stream()
                .filter(demo -> accounts.findByEmailLookup(emailFingerprint.of(demo.email()))
                        .isEmpty())
                .map(demo -> {
                    UserAccount user = UserAccount.createVerified(
                            UUID.randomUUID(),
                            EmailIdentity.of(demo.email(), emailFingerprint),
                            demo.displayName(),
                            demo.accountType(),
                            Set.of(demo.role()),
                            passwordHash,
                            now);
                    accounts.save(user);
                    preferencesStore.save(UserPreferences.defaultsFor(user.id(), now));
                    return demo.email();
                })
                .toList();
    }
}

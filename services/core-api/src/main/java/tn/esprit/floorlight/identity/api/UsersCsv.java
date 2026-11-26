package tn.esprit.floorlight.identity.api;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import tn.esprit.floorlight.identity.application.AccountView;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.AccountType;
import tn.esprit.floorlight.identity.domain.Role;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.shared.CsvDocument;

/**
 * Export CSV des comptes (ADR-022 D11) : les colonnes de l'écran, en français ; les dates en UTC,
 * au format ISO 8601, que tout tableur sait lire.
 */
final class UsersCsv {

    private static final Map<AccountType, String> TYPE_LABELS =
            Map.of(AccountType.COLLABORATOR, "Collaborateur", AccountType.CLIENT, "Client");
    private static final Map<AccountStatus, String> STATUS_LABELS = Map.of(
            AccountStatus.PENDING_VERIFICATION, "E-mail à confirmer",
            AccountStatus.INVITED, "Invité",
            AccountStatus.ACTIVE, "Actif",
            AccountStatus.DISABLED, "Désactivé",
            AccountStatus.DELETED, "Supprimé");
    private static final Map<String, String> ROLE_LABELS = Map.of(
            Role.ADMIN.name(), "Administrateur",
            Role.INSTRUCTOR.name(), "Formateur",
            Role.ANALYST.name(), "Analyste",
            Role.TRADER.name(), "Apprenant");
    private static final List<String> HEADERS = List.of(
            "Pseudonyme",
            "E-mail",
            "Type",
            "Rôles",
            "Statut",
            "Verrouillé",
            "Double authentification",
            "Démonstration",
            "Créé le (UTC)",
            "Dernière connexion (UTC)");

    private UsersCsv() {}

    static String of(List<AccountView> users, Instant now) {
        CsvDocument document = new CsvDocument(HEADERS);
        for (AccountView view : users) {
            UserAccount account = view.account();
            document.line(Arrays.asList(
                    account.displayName(),
                    account.email().orElse(null),
                    TYPE_LABELS.get(account.accountType()),
                    String.join(
                            ", ",
                            account.roleCodes().stream()
                                    .sorted()
                                    .map(role -> ROLE_LABELS.getOrDefault(role, role))
                                    .toList()),
                    STATUS_LABELS.get(account.status()),
                    yesNo(account.isLocked(now)),
                    yesNo(account.isTotpEnabled()),
                    yesNo(account.isDemo()),
                    account.createdAt().toString(),
                    account.lastLoginAt().map(Instant::toString).orElse(null)));
        }
        return document.text();
    }

    private static String yesNo(boolean value) {
        return value ? "oui" : "non";
    }
}

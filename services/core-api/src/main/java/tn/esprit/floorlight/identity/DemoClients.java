package tn.esprit.floorlight.identity;

import java.util.List;
import java.util.UUID;

/**
 * Clients de démonstration (étape E, ADR-017), pour le seul rejeu de {@code task seed:demo} :
 * comptes TRADER étiquetés « Démonstration », créés et connectés à l'instant rejoué, par cohortes.
 */
public interface DemoClients {

    /** Numéro de la prochaine cohorte : une de plus que la dernière (1 pour la première). */
    int nextCohort();

    /**
     * Crée un client de démonstration de cette cohorte à l'heure de l'horloge, avec le mot de passe
     * des comptes de démonstration ({@code DEMO_ACCOUNTS_PASSWORD}) ; renvoie son identifiant.
     */
    UUID create(int cohort, String email, String displayName);

    /** Jeton d'accès du client, émis à l'heure de l'horloge : il appelle l'API comme un client. */
    String accessToken(UUID clientId);

    /** Les clients de démonstration actifs, du plus ancien au plus récent. */
    List<UUID> active();

    /**
     * Retire un client : son compte est désactivé et ses sessions fermées. Rien n'est effacé : ses
     * exécutions, ses mouvements de liquidités et ses actions restent dans les journaux en ajout
     * seul (SEC-04).
     */
    void retire(UUID clientId);
}

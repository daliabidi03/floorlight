package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Comptes enregistrés (port du domaine, implémenté par Spring Data dans l'infrastructure). */
public interface UserAccounts {

    Optional<UserAccount> findById(UUID id);

    Optional<UserAccount> findByEmailLookup(String emailLookup);

    /**
     * Comme {@link #findByEmailLookup}, en réservant la ligne jusqu'à la fin de la transaction
     * ({@code SELECT … FOR UPDATE}) : les connexions simultanées d'un même compte passent l'une
     * après l'autre, sans conflit de version, et chaque échec compte pour le verrouillage.
     */
    Optional<UserAccount> findByEmailLookupForUpdate(String emailLookup);

    /** Comme {@link #findById}, en réservant la ligne (seconde étape d'une connexion avec 2FA). */
    Optional<UserAccount> findByIdForUpdate(UUID id);

    List<UserAccount> findAllById(Iterable<UUID> ids);

    UserAccount save(UserAccount account);

    /** Écrit tout de suite les comptes en attente : une écriture SQL qui les cite peut suivre. */
    void flush();

    /** Recherche paginée pour l'écran « Utilisateurs et rôles » (ADM-01), du plus récent au plus ancien. */
    UserSearchResult search(UserSearchCriteria criteria, UserSort sort, int page, int size);

    long countActiveWithRole(Role role);

    /**
     * Comptes réels créés depuis cet instant, quel que soit leur état (tableau de bord de
     * l'administration) : ni client synthétique de démonstration, ni compte d'essai (EXT-242).
     */
    long countCreatedSince(Instant since);

    /** Clients de démonstration actifs (ADR-017), du plus ancien au plus récent. */
    List<UUID> findActiveDemoClientIds();

    /** Dernier numéro de cohorte de démonstration (0 s'il n'y en a jamais eu). */
    int findLastDemoCohort();

    /** Tous les comptes clients, sans les lire en entier : l'adresse e-mail n'est pas déchiffrée (ADM-09). */
    List<ClientAccountSummary> findClientAccounts();
}

package tn.esprit.floorlight.identity.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Comptes enregistrés (port du domaine, implémenté par Spring Data dans l'infrastructure). */
public interface UserAccounts {

    Optional<UserAccount> findById(UUID id);

    Optional<UserAccount> findByEmailLookup(String emailLookup);

    List<UserAccount> findAllById(Iterable<UUID> ids);

    UserAccount save(UserAccount account);

    /** Recherche paginée pour l'écran « Utilisateurs & rôles » (ADM-01), du plus récent au plus ancien. */
    UserSearchResult search(UserSearchCriteria criteria, int page, int size);

    long countActiveWithRole(Role role);
}

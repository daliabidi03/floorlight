package tn.esprit.floorlight.identity.infrastructure;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import tn.esprit.floorlight.identity.domain.ClientAccountSummary;
import tn.esprit.floorlight.identity.domain.Role;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserAccounts;
import tn.esprit.floorlight.identity.domain.UserSearchCriteria;
import tn.esprit.floorlight.identity.domain.UserSearchResult;
import tn.esprit.floorlight.identity.domain.UserSort;

/**
 * Implémentation du port {@link UserAccounts} par Spring Data JPA : les méthodes simples sont
 * générées à partir de leur nom, la recherche est construite par {@link UserSearchSpecification}.
 * Toutes les requêtes sont paramétrées (aucune concaténation de texte saisi dans du SQL).
 */
public interface SpringDataUserAccounts
        extends JpaRepository<UserAccount, UUID>, JpaSpecificationExecutor<UserAccount>, UserAccounts {

    @Override
    default UserSearchResult search(UserSearchCriteria criteria, UserSort sort, int page, int size) {
        Page<UserAccount> result =
                findAll(UserSearchSpecification.matching(criteria), PageRequest.of(page, size, jpaSort(sort)));
        return new UserSearchResult(result.getContent(), result.getTotalElements());
    }

    /**
     * Le tri demandé, puis l'identifiant : deux comptes ex aequo gardent le même ordre d'une page à
     * l'autre. Un compte jamais connecté vient en dernier, dans les deux sens.
     */
    private static Sort jpaSort(UserSort sort) {
        String property = switch (sort.field()) {
            case DISPLAY_NAME -> "displayName";
            case LAST_LOGIN -> "lastLoginAt";
            case CREATED -> "createdAt";
        };
        Sort.Direction direction = sort.direction().isAscending() ? Sort.Direction.ASC : Sort.Direction.DESC;
        return Sort.by(new Sort.Order(direction, property, Sort.NullHandling.NULLS_LAST), Sort.Order.asc("id"));
    }

    @Override
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from UserAccount u where u.emailLookup = :emailLookup")
    Optional<UserAccount> findByEmailLookupForUpdate(@Param("emailLookup") String emailLookup);

    @Override
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from UserAccount u where u.id = :id")
    Optional<UserAccount> findByIdForUpdate(@Param("id") UUID id);

    @Override
    @Query("select count(distinct u) from UserAccount u join u.roleGrants g"
            + " where u.status = tn.esprit.floorlight.identity.domain.AccountStatus.ACTIVE and g.role = :role")
    long countActiveWithRole(@Param("role") Role role);

    @Override
    // Les inscrits réels : ni client synthétique de démonstration, ni compte d'essai (EXT-242 : le
    // tableau de bord en comptait 1 869 sur 7 jours, parcours et démonstration compris)
    @Query("select count(u) from UserAccount u where u.createdAt >= :since"
            + " and u.isDemo = false and u.isTestAccount = false")
    long countCreatedSince(@Param("since") Instant since);

    @Override
    @Query("select u.id from UserAccount u where u.isDemo = true"
            + " and u.status = tn.esprit.floorlight.identity.domain.AccountStatus.ACTIVE order by u.createdAt, u.id")
    List<UUID> findActiveDemoClientIds();

    @Override
    @Query("select new tn.esprit.floorlight.identity.domain.ClientAccountSummary("
            + "u.id, u.displayName, u.isDemo, u.isTestAccount, u.status, u.createdAt, u.lastLoginAt)"
            + " from UserAccount u where u.accountType = tn.esprit.floorlight.identity.domain.AccountType.CLIENT"
            + " order by u.displayName, u.id")
    List<ClientAccountSummary> findClientAccounts();

    @Override
    @Query("select coalesce(max(u.demoCohort), 0) from UserAccount u where u.isDemo = true")
    int findLastDemoCohort();
}

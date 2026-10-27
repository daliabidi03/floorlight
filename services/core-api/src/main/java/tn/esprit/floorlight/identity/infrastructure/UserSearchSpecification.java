package tn.esprit.floorlight.identity.infrastructure;

import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.UserAccount;
import tn.esprit.floorlight.identity.domain.UserSearchCriteria;

/** Filtres de la liste des utilisateurs, traduits en requête JPA paramétrée. */
final class UserSearchSpecification {

    private static final char LIKE_ESCAPE = '\\';

    private UserSearchSpecification() {}

    static Specification<UserAccount> matching(UserSearchCriteria criteria) {
        return (root, query, builder) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (criteria.displayNameFragment() != null) {
                String pattern =
                        "%" + escapeLikeWildcards(criteria.displayNameFragment().toLowerCase(Locale.ROOT)) + "%";
                predicates.add(builder.like(builder.lower(root.get("displayName")), pattern, LIKE_ESCAPE));
            }
            if (criteria.emailLookup() != null) {
                predicates.add(builder.equal(root.get("emailLookup"), criteria.emailLookup()));
            }
            if (criteria.accountType() != null) {
                predicates.add(builder.equal(root.get("accountType"), criteria.accountType()));
            }
            // Les comptes supprimés n'apparaissent que si on les demande explicitement
            predicates.add(
                    criteria.status() == null
                            ? builder.notEqual(root.get("status"), AccountStatus.DELETED)
                            : builder.equal(root.get("status"), criteria.status()));
            if (criteria.role() != null && query != null) {
                predicates.add(builder.equal(root.join("roleGrants").get("role"), criteria.role()));
                query.distinct(true);
            }
            return builder.and(predicates.toArray(Predicate[]::new));
        };
    }

    /** « % » et « _ » saisis par l'utilisateur sont cherchés tels quels, pas comme jokers. */
    private static String escapeLikeWildcards(String text) {
        return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}

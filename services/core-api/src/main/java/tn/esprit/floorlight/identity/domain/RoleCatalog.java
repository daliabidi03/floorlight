package tn.esprit.floorlight.identity.domain;

import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/** Rôles et permissions de la base (ADR-005 §4). */
public interface RoleCatalog {

    List<RoleDefinition> findAll();

    /** Union des permissions des rôles donnés. */
    default Set<String> permissionsOf(Collection<Role> roles) {
        return findAll().stream()
                .filter(definition -> roles.contains(definition.role()))
                .flatMap(definition -> definition.permissions().stream())
                .collect(Collectors.toUnmodifiableSet());
    }
}

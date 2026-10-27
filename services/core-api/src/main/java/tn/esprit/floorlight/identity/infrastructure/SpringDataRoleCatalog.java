package tn.esprit.floorlight.identity.infrastructure;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.floorlight.identity.domain.RoleCatalog;
import tn.esprit.floorlight.identity.domain.RoleDefinition;

/** Implémentation du port {@link RoleCatalog} par Spring Data JPA. */
public interface SpringDataRoleCatalog extends JpaRepository<RoleDefinition, String>, RoleCatalog {}

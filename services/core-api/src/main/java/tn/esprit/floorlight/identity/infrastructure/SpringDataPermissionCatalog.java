package tn.esprit.floorlight.identity.infrastructure;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.floorlight.identity.domain.Permission;
import tn.esprit.floorlight.identity.domain.PermissionCatalog;

/** Implémentation du port {@link PermissionCatalog} par Spring Data JPA. */
public interface SpringDataPermissionCatalog extends JpaRepository<Permission, String>, PermissionCatalog {}

package tn.esprit.floorlight.identity.domain;

import java.util.List;

/** Catalogue des permissions fines et de leurs descriptions. */
public interface PermissionCatalog {

    List<Permission> findAll();
}

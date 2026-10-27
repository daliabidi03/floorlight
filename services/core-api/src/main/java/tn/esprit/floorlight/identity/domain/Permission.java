package tn.esprit.floorlight.identity.domain;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Permission fine {@code ressource:action} et sa description (catalogue de l'ADR-005 §4). */
@Entity
@Table(name = "permissions")
public class Permission {

    @Id
    private String code;

    private String description;

    /** Réservé à JPA. */
    protected Permission() {}

    public String code() {
        return code;
    }

    public String description() {
        return description;
    }
}

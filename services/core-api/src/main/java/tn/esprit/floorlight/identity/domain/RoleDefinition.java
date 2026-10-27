package tn.esprit.floorlight.identity.domain;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Table;
import java.util.Set;

/** Un rôle et ses permissions fines, lus dans les tables {@code roles} et {@code role_permissions}. */
@Entity
@Table(name = "roles")
public class RoleDefinition {

    @Id
    private String code;

    private String label;

    private String description;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "role_permissions", joinColumns = @JoinColumn(name = "role_code"))
    @Column(name = "permission_code")
    private Set<String> permissions;

    /** Réservé à JPA. */
    protected RoleDefinition() {}

    public Role role() {
        return Role.valueOf(code);
    }

    public String label() {
        return label;
    }

    public String description() {
        return description;
    }

    public Set<String> permissions() {
        return Set.copyOf(permissions);
    }
}

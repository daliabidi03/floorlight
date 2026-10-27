package tn.esprit.floorlight.identity.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.time.Instant;
import java.util.UUID;

/** Attribution d'un rôle : qui l'a donné et quand (traçabilité, ADM-01). */
@Embeddable
public record RoleGrant(
        @Enumerated(EnumType.STRING) @Column(name = "role_code")
        Role role,

        @Column(name = "granted_by") UUID grantedBy,
        @Column(name = "granted_at") Instant grantedAt) {}

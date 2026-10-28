package tn.esprit.floorlight.identity.domain;

import java.util.Optional;
import java.util.UUID;

/** Dispositions enregistrées du tableau de bord (port du domaine, réalisé par JPA). */
public interface DashboardLayouts {

    Optional<DashboardLayout> findById(UUID userId);

    DashboardLayout save(DashboardLayout layout);

    void deleteById(UUID userId);
}

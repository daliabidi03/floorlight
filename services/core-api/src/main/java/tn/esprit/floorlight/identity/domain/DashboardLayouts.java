package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/** Dispositions enregistrées du tableau de bord (port du domaine, réalisé par JPA). */
public interface DashboardLayouts {

    Optional<DashboardLayout> findById(UUID userId);

    /**
     * Enregistre la disposition d'un utilisateur en une seule instruction : deux enregistrements
     * simultanés ne se gênent pas, le dernier arrivé l'emporte.
     */
    void saveWidgets(UUID userId, String widgets, Instant updatedAt);

    void deleteById(UUID userId);
}

package tn.esprit.floorlight.identity.infrastructure;

import java.time.Instant;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.identity.domain.DashboardLayout;
import tn.esprit.floorlight.identity.domain.DashboardLayouts;

@Repository
interface SpringDataDashboardLayouts extends JpaRepository<DashboardLayout, UUID>, DashboardLayouts {

    @Override
    @Modifying
    @Query(
            value =
                    "INSERT INTO core.dashboard_layouts (user_id, widgets, updated_at)"
                            + " VALUES (:userId, :widgets, :updatedAt)"
                            + " ON CONFLICT (user_id) DO UPDATE SET widgets = EXCLUDED.widgets, updated_at = EXCLUDED.updated_at",
            nativeQuery = true)
    void saveWidgets(UUID userId, String widgets, Instant updatedAt);
}

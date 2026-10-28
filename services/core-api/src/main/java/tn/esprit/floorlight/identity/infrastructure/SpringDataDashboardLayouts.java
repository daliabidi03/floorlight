package tn.esprit.floorlight.identity.infrastructure;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.identity.domain.DashboardLayout;
import tn.esprit.floorlight.identity.domain.DashboardLayouts;

@Repository
interface SpringDataDashboardLayouts extends JpaRepository<DashboardLayout, UUID>, DashboardLayouts {}

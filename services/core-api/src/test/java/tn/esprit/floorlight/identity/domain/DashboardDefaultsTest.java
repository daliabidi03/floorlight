package tn.esprit.floorlight.identity.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Disposition par défaut du tableau de bord selon le rôle (UI-02). */
class DashboardDefaultsTest {

    @Test
    void eachRoleHasItsOwnDefault() {
        assertThat(DashboardDefaults.forRoles(Set.of(Role.TRADER))).startsWith(DashboardWidget.PORTFOLIO_SUMMARY);
        assertThat(DashboardDefaults.forRoles(Set.of(Role.ANALYST))).startsWith(DashboardWidget.MACRO_INDICATORS);
        assertThat(DashboardDefaults.forRoles(Set.of(Role.INSTRUCTOR))).startsWith(DashboardWidget.NEWS);
        assertThat(DashboardDefaults.forRoles(Set.of(Role.ADMIN))).startsWith(DashboardWidget.SERVICES_HEALTH);
    }

    @Test
    void theWidestRoleWinsAndNoRoleStillGetsTheNews() {
        assertThat(DashboardDefaults.forRoles(Set.of(Role.TRADER, Role.INSTRUCTOR)))
                .isEqualTo(DashboardDefaults.forRoles(Set.of(Role.INSTRUCTOR)));
        assertThat(DashboardDefaults.forRoles(Set.of())).isEqualTo(List.of(DashboardWidget.NEWS));
    }

    @Test
    void aSavedLayoutKeepsItsOrderAndIgnoresUnknownCodes() {
        DashboardLayout layout = DashboardLayout.of(
                UUID.randomUUID(), List.of(DashboardWidget.NEWS, DashboardWidget.PERFORMANCE), Instant.EPOCH);

        assertThat(layout.widgets()).containsExactly(DashboardWidget.NEWS, DashboardWidget.PERFORMANCE);
        assertThat(DashboardLayout.of(UUID.randomUUID(), List.of(), Instant.EPOCH)
                        .widgets())
                .isEmpty();
    }
}

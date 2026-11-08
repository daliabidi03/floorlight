package tn.esprit.floorlight.identity.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.identity.application.DashboardService;

/** Disposition par défaut du tableau de bord selon le rôle (UI-02). */
class DashboardDefaultsTest {

    @Test
    void eachRoleHasItsOwnDefaultWithThePlanetOfMarketsFirst() {
        assertThat(DashboardDefaults.forRoles(Set.of(Role.TRADER)))
                .startsWith(
                        DashboardWidget.MARKETS_PLANET,
                        DashboardWidget.WATCHLIST,
                        DashboardWidget.POSITIONS,
                        DashboardWidget.ALLOCATION)
                .contains(DashboardWidget.RISK_SUMMARY, DashboardWidget.PERFORMANCE, DashboardWidget.POSITION_NEWS)
                .contains(DashboardWidget.MARKET_HEATMAP, DashboardWidget.ECONOMIC_CALENDAR)
                .endsWith(DashboardWidget.NEWS);
        // Lot 8 (EXT-42) : carte de chaleur et calendrier pour ceux qui lisent les marchés
        assertThat(DashboardDefaults.forRoles(Set.of(Role.ANALYST)))
                .startsWith(DashboardWidget.MARKETS_PLANET, DashboardWidget.MARKET_HEATMAP, DashboardWidget.WATCHLIST)
                .contains(DashboardWidget.ECONOMIC_CALENDAR, DashboardWidget.MACRO_INDICATORS);
        assertThat(DashboardDefaults.forRoles(Set.of(Role.INSTRUCTOR)))
                .startsWith(DashboardWidget.MARKETS_PLANET, DashboardWidget.MARKET_HEATMAP, DashboardWidget.NEWS);
        assertThat(DashboardDefaults.forRoles(Set.of(Role.ADMIN)))
                .startsWith(DashboardWidget.MARKETS_PLANET, DashboardWidget.SERVICES_HEALTH);
    }

    /** Un widget de plus que la limite : relever MAX_WIDGETS et la contrainte de la table (V24). */
    @Test
    void everyWidgetFitsInALayout() {
        assertThat(DashboardWidget.values().length).isLessThanOrEqualTo(DashboardService.MAX_WIDGETS);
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

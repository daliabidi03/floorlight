package tn.esprit.floorlight.identity.domain;

import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * Disposition par défaut du tableau de bord, selon le rôle (UI-02, ADR-012 D20). Un utilisateur qui a
 * plusieurs rôles reçoit celle de son rôle le plus large : administrateur, formateur, analyste, trader.
 * « La planète des marchés » est en tête pour tous (EXT-11). Pour un trader, l'écran pose la question
 * « Comment va mon portefeuille ? » : ses positions, sa répartition et son risque suivent la planète,
 * puis sa performance, ses alertes et ses actualités ; « Marchés en direct » ferme la page (passe de
 * design 3, critique de design du 04/11/2026 : les positions arrivaient 3 000 px plus bas). La
 * valeur du portefeuille est dans l'en-tête de l'écran (ADR-013 D6). Lot 8 (EXT-42, ADR-048 D2) : la
 * liste de suivi, la carte de chaleur et le calendrier macroéconomique rejoignent les dispositions.
 */
public final class DashboardDefaults {

    private static final List<Role> PRIORITY = List.of(Role.ADMIN, Role.INSTRUCTOR, Role.ANALYST, Role.TRADER);

    private static final Map<Role, List<DashboardWidget>> BY_ROLE = Map.of(
            Role.TRADER,
            List.of(
                    DashboardWidget.MARKETS_PLANET,
                    DashboardWidget.WATCHLIST,
                    DashboardWidget.POSITIONS,
                    DashboardWidget.ALLOCATION,
                    DashboardWidget.RISK_SUMMARY,
                    DashboardWidget.PERFORMANCE,
                    DashboardWidget.RISK_ALERTS,
                    DashboardWidget.POSITION_NEWS,
                    DashboardWidget.RECENT_TRANSACTIONS,
                    DashboardWidget.MARKET_HEATMAP,
                    DashboardWidget.ECONOMIC_CALENDAR,
                    DashboardWidget.NEWS),
            Role.ANALYST,
            List.of(
                    DashboardWidget.MARKETS_PLANET,
                    DashboardWidget.MARKET_HEATMAP,
                    DashboardWidget.WATCHLIST,
                    DashboardWidget.ECONOMIC_CALENDAR,
                    DashboardWidget.MACRO_INDICATORS,
                    DashboardWidget.NEWS),
            Role.INSTRUCTOR,
            List.of(
                    DashboardWidget.MARKETS_PLANET,
                    DashboardWidget.MARKET_HEATMAP,
                    DashboardWidget.NEWS,
                    DashboardWidget.ECONOMIC_CALENDAR,
                    DashboardWidget.MACRO_INDICATORS),
            Role.ADMIN,
            List.of(
                    DashboardWidget.MARKETS_PLANET,
                    DashboardWidget.SERVICES_HEALTH,
                    DashboardWidget.NEWS,
                    DashboardWidget.MACRO_INDICATORS));

    private DashboardDefaults() {}

    public static List<DashboardWidget> forRoles(Collection<Role> roles) {
        return PRIORITY.stream()
                .filter(roles::contains)
                .findFirst()
                .map(BY_ROLE::get)
                .orElse(List.of(DashboardWidget.NEWS));
    }
}

package tn.esprit.floorlight.identity.domain;

import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * Disposition par défaut du tableau de bord, selon le rôle (UI-02, ADR-012 D20). Un utilisateur qui a
 * plusieurs rôles reçoit celle de son rôle le plus large : administrateur, formateur, analyste, trader.
 * « La planète des marchés » est en tête pour tous (EXT-11). « Marchés en direct » la suit pour un
 * trader : places, plus fortes variations et derniers titres, la carte qui lui sert le plus. La
 * valeur du portefeuille est dans l'en-tête de l'écran, le résumé « Mon portefeuille » reste à
 * ajouter (ADR-013 D6).
 */
public final class DashboardDefaults {

    private static final List<Role> PRIORITY = List.of(Role.ADMIN, Role.INSTRUCTOR, Role.ANALYST, Role.TRADER);

    private static final Map<Role, List<DashboardWidget>> BY_ROLE = Map.of(
            Role.TRADER,
            List.of(
                    DashboardWidget.MARKETS_PLANET,
                    DashboardWidget.NEWS,
                    DashboardWidget.PERFORMANCE,
                    DashboardWidget.ALLOCATION,
                    DashboardWidget.RISK_SUMMARY,
                    DashboardWidget.POSITIONS,
                    DashboardWidget.RISK_ALERTS,
                    DashboardWidget.POSITION_NEWS,
                    DashboardWidget.RECENT_TRANSACTIONS),
            Role.ANALYST,
            List.of(DashboardWidget.MARKETS_PLANET, DashboardWidget.MACRO_INDICATORS, DashboardWidget.NEWS),
            Role.INSTRUCTOR,
            List.of(DashboardWidget.MARKETS_PLANET, DashboardWidget.NEWS, DashboardWidget.MACRO_INDICATORS),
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

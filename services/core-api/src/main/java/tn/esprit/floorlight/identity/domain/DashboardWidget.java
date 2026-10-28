package tn.esprit.floorlight.identity.domain;

/**
 * Widgets du tableau de bord (UI-02, ADR-012 D20), chacun réservé à une permission : un widget n'est
 * proposé, enregistré ou affiché que si l'utilisateur peut voir ses données.
 */
public enum DashboardWidget {
    PORTFOLIO_SUMMARY("Mon portefeuille", "portfolio:manage"),
    PERFORMANCE("Performance", "portfolio:manage"),
    RISK_ALERTS("Alertes de risque", "portfolio:manage"),
    RECENT_TRANSACTIONS("Dernières transactions", "portfolio:manage"),
    NEWS("Actualités", "market:read"),
    MACRO_INDICATORS("Indicateurs macroéconomiques", "market:read"),
    SERVICES_HEALTH("État des services", "supervision:read");

    private final String label;
    private final String permission;

    DashboardWidget(String label, String permission) {
        this.label = label;
        this.permission = permission;
    }

    public String label() {
        return label;
    }

    public String permission() {
        return permission;
    }
}

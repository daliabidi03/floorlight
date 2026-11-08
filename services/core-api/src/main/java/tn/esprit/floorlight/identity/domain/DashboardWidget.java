package tn.esprit.floorlight.identity.domain;

/**
 * Widgets du tableau de bord (UI-02, ADR-012 D20, ADR-013 D6), chacun réservé à une permission : un
 * widget n'est proposé, enregistré ou affiché que si l'utilisateur peut voir ses données. L'ordre
 * est celui de la liste « Widget à ajouter ».
 */
public enum DashboardWidget {
    MARKETS_PLANET("La planète des marchés", "market:read"),
    WATCHLIST("Ma liste de suivi", "market:read"),
    MARKET_HEATMAP("Carte de chaleur", "market:read"),
    PORTFOLIO_SUMMARY("Mon portefeuille", "portfolio:manage"),
    PERFORMANCE("Performance", "portfolio:manage"),
    ALLOCATION("Répartition", "portfolio:manage"),
    RISK_SUMMARY("Risque du portefeuille", "portfolio:manage"),
    POSITIONS("Positions en direct", "portfolio:manage"),
    RISK_ALERTS("Alertes de risque", "portfolio:manage"),
    POSITION_NEWS("Actualités de mes positions", "portfolio:manage"),
    RECENT_TRANSACTIONS("Dernières transactions", "portfolio:manage"),
    NEWS("Marchés en direct", "market:read"),
    MACRO_INDICATORS("Indicateurs macroéconomiques", "market:read"),
    ECONOMIC_CALENDAR("Calendrier macroéconomique", "market:read"),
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

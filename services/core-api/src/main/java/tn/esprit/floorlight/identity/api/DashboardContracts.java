package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import tn.esprit.floorlight.identity.application.DashboardService;
import tn.esprit.floorlight.identity.application.DashboardService.Dashboard;
import tn.esprit.floorlight.identity.domain.DashboardWidget;

/** Contrat du tableau de bord personnalisé (UI-02). */
final class DashboardContracts {

    private DashboardContracts() {}

    record ReplaceDashboardRequest(
            @Schema(description = "Widgets dans l'ordre d'affichage") @NotNull @Size(max = DashboardService.MAX_WIDGETS)
            List<@NotNull DashboardWidget> widgets) {}

    record DashboardWidgetResponse(
            DashboardWidget code,
            @Schema(example = "Performance") String label) {

        static DashboardWidgetResponse from(DashboardWidget widget) {
            return new DashboardWidgetResponse(widget, widget.label());
        }
    }

    record DashboardResponse(
            @Schema(description = "Widgets affichés, dans l'ordre")
            List<DashboardWidgetResponse> widgets,

            @Schema(description = "Vrai : disposition par défaut du rôle, rien d'enregistré")
            boolean isDefault,

            @Schema(description = "Widgets permis à cet utilisateur")
            List<DashboardWidgetResponse> available) {

        static DashboardResponse from(Dashboard dashboard) {
            return new DashboardResponse(
                    dashboard.widgets().stream()
                            .map(DashboardWidgetResponse::from)
                            .toList(),
                    dashboard.isDefault(),
                    dashboard.available().stream()
                            .map(DashboardWidgetResponse::from)
                            .toList());
        }
    }
}

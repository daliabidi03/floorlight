package tn.esprit.floorlight.identity.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

/** Les widgets choisis par un utilisateur, dans leur ordre (UI-02). */
@Entity
@Table(name = "dashboard_layouts")
public class DashboardLayout {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    /** Codes séparés par des virgules ; aucun code ne contient de virgule. */
    private String widgets;

    @Column(name = "updated_at")
    private Instant updatedAt;

    /** Réservé à JPA. */
    protected DashboardLayout() {}

    public static DashboardLayout of(UUID userId, List<DashboardWidget> widgets, Instant now) {
        DashboardLayout layout = new DashboardLayout();
        layout.userId = userId;
        layout.widgets = encoded(widgets);
        layout.updatedAt = now;
        return layout;
    }

    /** Les codes dans l'ordre, séparés par des virgules, comme en base. */
    public static String encoded(List<DashboardWidget> widgets) {
        return widgets.stream().map(DashboardWidget::name).collect(Collectors.joining(","));
    }

    /** Les widgets enregistrés ; un code que la plateforme ne connaît plus est ignoré. */
    public List<DashboardWidget> widgets() {
        if (widgets.isEmpty()) {
            return List.of();
        }
        return Arrays.stream(widgets.split(","))
                .flatMap(code -> Arrays.stream(DashboardWidget.values())
                        .filter(widget -> widget.name().equals(code)))
                .toList();
    }
}

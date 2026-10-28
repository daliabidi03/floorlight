package tn.esprit.floorlight.identity.application;

import java.time.Clock;
import java.util.Arrays;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.domain.DashboardDefaults;
import tn.esprit.floorlight.identity.domain.DashboardLayout;
import tn.esprit.floorlight.identity.domain.DashboardLayouts;
import tn.esprit.floorlight.identity.domain.DashboardWidget;
import tn.esprit.floorlight.identity.domain.Role;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Tableau de bord de chaque utilisateur (UI-02, ADR-012 D20) : ses widgets dans son ordre, sinon la
 * disposition par défaut de son rôle. Seuls les widgets permis par ses permissions sont proposés,
 * enregistrés et rendus.
 */
@Service
public class DashboardService {

    public static final int MAX_WIDGETS = 12;

    private final DashboardLayouts layouts;
    private final Clock clock;

    DashboardService(DashboardLayouts layouts, Clock clock) {
        this.layouts = layouts;
        this.clock = clock;
    }

    /** Ce que l'utilisateur voit, et ce qu'il peut ajouter. */
    public record Dashboard(List<DashboardWidget> widgets, boolean isDefault, List<DashboardWidget> available) {}

    @Transactional(readOnly = true)
    public Dashboard dashboardOf(UUID userId, Collection<Role> roles, Set<String> permissions) {
        return layouts.findById(userId)
                .map(layout -> view(layout.widgets(), false, permissions))
                .orElseGet(() -> view(DashboardDefaults.forRoles(roles), true, permissions));
    }

    @Transactional
    public Dashboard replace(UUID userId, Set<String> permissions, List<DashboardWidget> widgets) {
        if (new HashSet<>(widgets).size() != widgets.size()) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION, "DUPLICATE_WIDGET", "Chaque widget ne figure qu'une fois au tableau de bord.");
        }
        widgets.stream()
                .filter(widget -> !permissions.contains(widget.permission()))
                .findFirst()
                .ifPresent(widget -> {
                    throw new BusinessException(
                            Kind.FORBIDDEN,
                            "WIDGET_NOT_ALLOWED",
                            "Le widget « " + widget.label() + " » n'est pas disponible avec vos droits.");
                });
        DashboardLayout layout = layouts.findById(userId)
                .map(found -> {
                    found.replace(widgets, clock.instant());
                    return found;
                })
                .orElseGet(() -> DashboardLayout.of(userId, widgets, clock.instant()));
        layouts.save(layout);
        return view(widgets, false, permissions);
    }

    /** Retour à la disposition par défaut du rôle. */
    @Transactional
    public Dashboard reset(UUID userId, Collection<Role> roles, Set<String> permissions) {
        if (layouts.findById(userId).isPresent()) {
            layouts.deleteById(userId);
        }
        return view(DashboardDefaults.forRoles(roles), true, permissions);
    }

    private static Dashboard view(List<DashboardWidget> widgets, boolean isDefault, Set<String> permissions) {
        return new Dashboard(
                widgets.stream()
                        .filter(widget -> permissions.contains(widget.permission()))
                        .toList(),
                isDefault,
                Arrays.stream(DashboardWidget.values())
                        .filter(widget -> permissions.contains(widget.permission()))
                        .toList());
    }
}

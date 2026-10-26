package tn.esprit.salledemarche.admin.domain;

import java.util.Map;

/**
 * État d'un service : UP seulement si toutes ses dépendances sont UP. Même forme que la réponse
 * {@code /health} des services Python, pour que l'écran Supervision les traite de la même façon.
 */
public record ServiceHealth(
        ComponentStatus status, String service, String version, Map<String, ComponentStatus> checks) {

    public ServiceHealth {
        checks = Map.copyOf(checks);
    }

    public static ServiceHealth of(String service, String version, Map<String, ComponentStatus> checks) {
        boolean allUp = checks.values().stream().allMatch(ComponentStatus.UP::equals);
        return new ServiceHealth(allUp ? ComponentStatus.UP : ComponentStatus.DOWN, service, version, checks);
    }

    public boolean isUp() {
        return status == ComponentStatus.UP;
    }
}

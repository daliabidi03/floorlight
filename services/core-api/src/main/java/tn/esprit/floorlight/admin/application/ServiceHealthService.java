package tn.esprit.floorlight.admin.application;

import java.util.Map;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.admin.domain.ComponentStatus;
import tn.esprit.floorlight.admin.domain.DatabaseProbe;
import tn.esprit.floorlight.admin.domain.ServiceHealth;

/** Cas d'usage « état du service » : interroge chaque dépendance de core-api. */
@Service
public class ServiceHealthService {

    static final String SERVICE_NAME = "core-api";
    static final String DATABASE_CHECK = "database";

    private final DatabaseProbe databaseProbe;
    private final PlatformProperties platformProperties;

    public ServiceHealthService(DatabaseProbe databaseProbe, PlatformProperties platformProperties) {
        this.databaseProbe = databaseProbe;
        this.platformProperties = platformProperties;
    }

    public ServiceHealth currentHealth() {
        ComponentStatus database = databaseProbe.isReachable() ? ComponentStatus.UP : ComponentStatus.DOWN;
        return ServiceHealth.of(SERVICE_NAME, platformProperties.version(), Map.of(DATABASE_CHECK, database));
    }
}

package tn.esprit.salledemarche.admin.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.util.Map;
import tn.esprit.salledemarche.admin.domain.ComponentStatus;
import tn.esprit.salledemarche.admin.domain.ServiceHealth;

@Schema(description = "État du service et de chacune de ses dépendances")
public record ServiceHealthResponse(
        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) ComponentStatus status,

        @Schema(example = "core-api", requiredMode = Schema.RequiredMode.REQUIRED)
        String service,

        @Schema(example = "0.1.0", requiredMode = Schema.RequiredMode.REQUIRED)
        String version,

        @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Map<String, ComponentStatus> checks) {

    static ServiceHealthResponse from(ServiceHealth health) {
        return new ServiceHealthResponse(health.status(), health.service(), health.version(), health.checks());
    }
}

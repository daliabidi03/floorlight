package tn.esprit.salledemarche.admin.api;

import io.swagger.v3.oas.annotations.media.Schema;
import tn.esprit.salledemarche.admin.application.PlatformInfo;

@Schema(description = "Identité de la plateforme")
public record PlatformInfoResponse(
        @Schema(example = "Floorlight", requiredMode = Schema.RequiredMode.REQUIRED)
        String name,

        @Schema(example = "0.1.0", requiredMode = Schema.RequiredMode.REQUIRED)
        String version,

        @Schema(example = "development", requiredMode = Schema.RequiredMode.REQUIRED)
        String environment) {

    static PlatformInfoResponse from(PlatformInfo info) {
        return new PlatformInfoResponse(info.name(), info.version(), info.environment());
    }
}

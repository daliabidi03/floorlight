package tn.esprit.salledemarche.admin.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.salledemarche.admin.application.PlatformInfoService;

@RestController
@RequestMapping("/api/v1/platform")
@Tag(name = "Plateforme")
public class PlatformInfoController {

    private final PlatformInfoService platformInfoService;

    public PlatformInfoController(PlatformInfoService platformInfoService) {
        this.platformInfoService = platformInfoService;
    }

    @GetMapping("/info")
    @Operation(operationId = "getPlatformInfo", summary = "Nom, version et environnement de la plateforme")
    public PlatformInfoResponse getInfo() {
        return PlatformInfoResponse.from(platformInfoService.currentInfo());
    }
}

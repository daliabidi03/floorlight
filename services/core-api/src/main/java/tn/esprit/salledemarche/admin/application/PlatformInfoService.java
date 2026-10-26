package tn.esprit.salledemarche.admin.application;

import org.springframework.stereotype.Service;

/** Cas d'usage « connaître la plateforme » : nom, version et environnement en cours. */
@Service
public class PlatformInfoService {

    private final PlatformProperties properties;

    public PlatformInfoService(PlatformProperties properties) {
        this.properties = properties;
    }

    public PlatformInfo currentInfo() {
        return new PlatformInfo(properties.name(), properties.version(), properties.environment());
    }
}

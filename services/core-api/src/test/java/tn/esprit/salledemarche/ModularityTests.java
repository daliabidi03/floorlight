package tn.esprit.salledemarche;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

/** Les modules métier ne communiquent que par leur API publique ou par événements (CLAUDE.md §5). */
class ModularityTests {

    private final ApplicationModules modules = ApplicationModules.of(CoreApiApplication.class);

    @Test
    void modulesRespectTheirBoundaries() {
        modules.verify();
    }

    @Test
    void everyModuleOfTheArchitectureExists() {
        assertThat(modules.stream().map(module -> module.getIdentifier().toString()))
                .contains(
                        "identity",
                        "market",
                        "trading",
                        "portfolio",
                        "risk",
                        "learning",
                        "challenges",
                        "admin",
                        "audit",
                        "shared");
    }
}

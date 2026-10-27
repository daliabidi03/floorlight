package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration;

/** Hors développement, la route de création des comptes de démonstration n'existe pas (ADR-005 §7). */
@SpringBootTest(properties = "floorlight.platform.environment=production")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class ProductionEnvironmentIntegrationTest {

    @Autowired
    private MockMvcTester mockMvc;

    @Test
    void demoAccountsCannotBeCreatedInProduction() {
        assertThat(mockMvc.post().uri("/internal/v1/demo-accounts")).hasStatus(404);
    }
}

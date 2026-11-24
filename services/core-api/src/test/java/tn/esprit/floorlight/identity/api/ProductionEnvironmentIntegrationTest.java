package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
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

    @Test
    void examplePortfoliosCannotBeCreatedInProduction() {
        assertThat(mockMvc.post()
                        .uri("/internal/v1/example-portfolios")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ownerId\":\"" + UUID.randomUUID() + "\"}"))
                .hasStatus(404);
    }

    @Test
    void examplePortfoliosCannotBeRetiredInProduction() {
        // ADR-107 D4 : le retrait d'un exemple n'existe qu'en développement, comme son ouverture
        assertThat(mockMvc.post()
                        .uri("/internal/v1/example-portfolios/" + UUID.randomUUID() + "/retirement")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Essai.\"}"))
                .hasStatus(404);
    }
}

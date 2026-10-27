package tn.esprit.floorlight;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import io.swagger.v3.oas.annotations.servers.Server;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

/**
 * Point d'entrée de core-api. Chaque sous-package direct est un module Spring Modulith dont les
 * frontières sont vérifiées par {@code ModularityTests}.
 */
@SpringBootApplication
@ConfigurationPropertiesScan
@OpenAPIDefinition(
        info =
                @Info(
                        title = "Floorlight — core-api",
                        version = "${floorlight.platform.version}",
                        description = "Cœur métier de Floorlight : identité, ordres, portefeuilles, risque, "
                                + "formation, concours, administration, audit."),
        // Le navigateur appelle toujours le gateway, à la même adresse que l'interface
        servers = @Server(url = "/", description = "Via le gateway"))
// Jeton d'accès JWT ES256 envoyé dans l'en-tête Authorization (ADR-005 §1)
@SecurityScheme(name = "bearerAuth", type = SecuritySchemeType.HTTP, scheme = "bearer", bearerFormat = "JWT")
public class CoreApiApplication {

    public static void main(String[] args) {
        SpringApplication.run(CoreApiApplication.class, args);
    }
}

package tn.esprit.floorlight.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.Properties;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.config.YamlPropertiesFactoryBean;
import org.springframework.boot.convert.DurationStyle;
import org.springframework.core.io.ClassPathResource;

/**
 * Réglage de production du pool de connexions du gateway : une connexion inactive est jetée avant
 * que les services ne la ferment (voir {@link GatewayIdleConnectionTest} pour le mécanisme).
 */
class GatewayConnectionPoolSettingsTest {

    /** Délai de maintien d'uvicorn dans les services Python (KEEP_ALIVE_SECONDS de app/__main__.py). */
    private static final Duration PYTHON_SERVICES_KEEP_ALIVE = Duration.ofSeconds(15);

    @Test
    void idleConnectionsAreDroppedBeforeThePythonServicesCloseThem() {
        YamlPropertiesFactoryBean yaml = new YamlPropertiesFactoryBean();
        yaml.setResources(new ClassPathResource("application.yml"));
        Properties properties = yaml.getObject();

        String maxIdleTime =
                properties.getProperty("spring.cloud.gateway.server.webflux.httpclient.pool.max-idle-time");

        assertThat(maxIdleTime).isNotNull();
        assertThat(DurationStyle.detectAndParse(maxIdleTime)).isLessThan(PYTHON_SERVICES_KEEP_ALIVE);
    }
}

package tn.esprit.salledemarche.admin.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;

class ServiceHealthTest {

    @Test
    void serviceIsUpWhenEveryDependencyIsUp() {
        ServiceHealth health = ServiceHealth.of("core-api", "1.0.0", Map.of("database", ComponentStatus.UP));

        assertThat(health.status()).isEqualTo(ComponentStatus.UP);
        assertThat(health.isUp()).isTrue();
    }

    @Test
    void serviceIsDownAsSoonAsOneDependencyIsDown() {
        ServiceHealth health = ServiceHealth.of(
                "core-api", "1.0.0", Map.of("database", ComponentStatus.DOWN, "redis", ComponentStatus.UP));

        assertThat(health.status()).isEqualTo(ComponentStatus.DOWN);
        assertThat(health.isUp()).isFalse();
    }
}

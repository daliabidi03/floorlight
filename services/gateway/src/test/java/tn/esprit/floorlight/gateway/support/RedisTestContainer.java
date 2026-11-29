package tn.esprit.floorlight.gateway.support;

import org.springframework.test.context.DynamicPropertyRegistry;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * Un vrai Redis pour les compteurs du rate limiting, démarré une seule fois pour tous les tests et
 * arrêté par Testcontainers à la fin. Chaque test qui démarre le gateway y branche sa connexion.
 */
public final class RedisTestContainer {

    /** Même image que docker-compose.yml. */
    private static final DockerImageName IMAGE = DockerImageName.parse("redis:8.10.3-alpine");

    private static final int REDIS_PORT = 6379;

    private static final GenericContainer<?> REDIS = startRedis();

    private RedisTestContainer() {}

    public static void registerConnection(DynamicPropertyRegistry registry) {
        registry.add("REDIS_HOST", REDIS::getHost);
        registry.add("REDIS_PORT", () -> REDIS.getMappedPort(REDIS_PORT));
    }

    private static GenericContainer<?> startRedis() {
        // Partagé par tous les tests : Testcontainers (Ryuk) l'arrête à la fin de la JVM
        GenericContainer<?> redis = new GenericContainer<>(IMAGE);
        redis.withExposedPorts(REDIS_PORT);
        redis.start();
        return redis;
    }
}

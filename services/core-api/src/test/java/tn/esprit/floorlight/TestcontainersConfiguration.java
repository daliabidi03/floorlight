package tn.esprit.floorlight;

import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.SecureRandom;
import java.security.spec.ECGenParameterSpec;
import java.util.Base64;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.DynamicPropertyRegistrar;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;
import org.testcontainers.utility.MountableFile;
import tn.esprit.floorlight.support.FakeInstrumentCatalogue;
import tn.esprit.floorlight.support.ManualTaskExecutor;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.RecordingNotificationMailer;
import tn.esprit.floorlight.support.RecordingOrderUpdates;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tn.esprit.floorlight.support.ScriptedGameRoomPlayers;
import tn.esprit.floorlight.support.ScriptedGameRoomScores;
import tn.esprit.floorlight.support.ScriptedLiveStrategyEngine;
import tn.esprit.floorlight.support.ScriptedOidcClient;
import tn.esprit.floorlight.support.ScriptedPerformanceCalculator;
import tn.esprit.floorlight.support.ScriptedRelayedReadings;
import tn.esprit.floorlight.support.ScriptedReportRenderer;
import tn.esprit.floorlight.support.ScriptedRiskCalculator;
import tn.esprit.floorlight.support.TestClock;

/**
 * Un vrai PostgreSQL et un vrai Redis, des mêmes versions qu'en production (ADR-001), démarrés par
 * Testcontainers, et des clés de sécurité générées pour la durée des tests (jamais écrites dans le
 * code ni dans un fichier).
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfiguration {

    static final String POSTGRES_IMAGE = "postgres:18.6-alpine";
    static final String REDIS_IMAGE = "redis:8.10.3-alpine";
    /** Script de la base de Docker (infra/postgres/init), lu depuis le dossier de core-api. */
    static final Path QUERY_TRACKING_SCRIPT = Path.of("../../infra/postgres/init/02-suivi-des-requetes.sql");

    private static final int REDIS_PORT = 6379;
    private static final int SECRET_KEY_BYTES = 32;

    /**
     * Comme sur la plateforme (ADR-018) : suivi des requêtes chargé au démarrage, extension créée par
     * le même fichier que la base de Docker. {@code fsync=off} : la commande par défaut de
     * Testcontainers, gardée pour la vitesse des tests. Le conteneur est arrêté par Spring à la
     * fermeture du contexte de test.
     */
    @Bean(destroyMethod = "stop")
    @ServiceConnection
    PostgreSQLContainer postgresContainer() {
        PostgreSQLContainer postgres = new PostgreSQLContainer(DockerImageName.parse(POSTGRES_IMAGE));
        postgres.withCommand("postgres", "-c", "fsync=off", "-c", "shared_preload_libraries=pg_stat_statements")
                .withCopyFileToContainer(
                        MountableFile.forHostPath(QUERY_TRACKING_SCRIPT),
                        "/docker-entrypoint-initdb.d/02-suivi-des-requetes.sql");
        return postgres;
    }

    /**
     * Cotations publiées par market-engine (ADR-002 D5) : les tests y publient eux-mêmes. Arrêté par
     * Spring à la fermeture du contexte de test.
     */
    @Bean(destroyMethod = "stop")
    @ServiceConnection(name = "redis")
    GenericContainer<?> redisContainer() {
        GenericContainer<?> redis = new GenericContainer<>(DockerImageName.parse(REDIS_IMAGE));
        redis.withExposedPorts(REDIS_PORT);
        return redis;
    }

    /** Les e-mails sont enregistrés en mémoire au lieu d'être envoyés. */
    @Bean
    @Primary
    RecordingIdentityMailer recordingIdentityMailer() {
        return new RecordingIdentityMailer();
    }

    /** Avis « ordre mis à jour » envoyés aux propriétaires, gardés pour les vérifier. */
    @Bean
    @Primary
    RecordingNotificationMailer recordingNotificationMailer() {
        return new RecordingNotificationMailer();
    }

    @Bean
    RecordingOrderUpdates recordingOrderUpdates() {
        return new RecordingOrderUpdates();
    }

    /** Catalogue des instruments : market-engine ne tourne pas pendant ces tests. */
    @Bean
    @Primary
    FakeInstrumentCatalogue fakeInstrumentCatalogue() {
        return new FakeInstrumentCatalogue();
    }

    /** Modèle d'exécution scriptable (le vrai est en Python, dans market-engine). */
    @Bean
    @Primary
    ScriptedExecutionModel scriptedExecutionModel() {
        return new ScriptedExecutionModel();
    }

    /** Calcul du risque scriptable (le vrai est en Python, dans market-engine). */
    @Bean
    @Primary
    ScriptedRiskCalculator scriptedRiskCalculator() {
        return new ScriptedRiskCalculator();
    }

    /** Calcul de la performance scriptable (le vrai est en Python, dans market-engine). */
    @Bean
    @Primary
    ScriptedPerformanceCalculator scriptedPerformanceCalculator() {
        return new ScriptedPerformanceCalculator();
    }

    /**
     * Fil des mesures de risque après exécution, déroulé quand le test le demande : la mesure d'un
     * test ne peut pas tomber au milieu d'un autre. Le remplace seulement là où il est demandé par
     * son nom.
     */
    @Bean(defaultCandidate = false)
    @Primary
    @Qualifier("riskReviewExecutor")
    ManualTaskExecutor manualRiskReviewExecutor() {
        return new ManualTaskExecutor();
    }

    /** Horloge que les tests peuvent avancer ; elle suit l'heure réelle par défaut. */
    @Bean
    @Primary
    ScriptedLiveStrategyEngine scriptedLiveStrategyEngine() {
        return new ScriptedLiveStrategyEngine();
    }

    /** Scores de la Salle des jeux scriptables (les vrais sont tenus par market-engine). */
    @Bean
    @Primary
    ScriptedGameRoomScores scriptedGameRoomScores() {
        return new ScriptedGameRoomScores();
    }

    /** Fournisseur OIDC des tests : les vrais (Google, Microsoft, Apple) ne sont jamais appelés. */
    @Bean
    @Primary
    ScriptedOidcClient scriptedOidcClient() {
        return new ScriptedOidcClient();
    }

    /** Joueurs de la Salle des jeux scriptables, pour le suivi de l'administration (EXT-48). */
    @Bean
    @Primary
    ScriptedGameRoomPlayers scriptedGameRoomPlayers() {
        return new ScriptedGameRoomPlayers();
    }

    /** Lectures du Command Center chez les autres services, scriptées (EXT-243, B.7). */
    @Bean
    @Primary
    ScriptedRelayedReadings scriptedRelayedReadings() {
        return new ScriptedRelayedReadings();
    }

    @Bean
    @Primary
    ScriptedReportRenderer scriptedReportRenderer() {
        return new ScriptedReportRenderer();
    }

    @Bean
    @Primary
    TestClock testClock() {
        return new TestClock();
    }

    /**
     * La veille du marché n'est lancée que par les tests (jamais par l'horloge au milieu d'un test),
     * par lots de deux portefeuilles pour qu'une veille courte en compte déjà plusieurs.
     */
    @Bean
    DynamicPropertyRegistrar riskSweepDrivenByTests() {
        return registry -> {
            registry.add("floorlight.risk.alert-sweep-interval", () -> "1h");
            registry.add("floorlight.risk.alert-sweep-batch-size", () -> "2");
        };
    }

    /** Pas de Prometheus dans les tests : un port fermé, refusé tout de suite (supervision, ADM-12). */
    @Bean
    DynamicPropertyRegistrar supervisionWithoutPrometheus() {
        return registry -> registry.add("floorlight.supervision.prometheus-url", () -> "http://localhost:1");
    }

    @Bean
    DynamicPropertyRegistrar securityKeys() {
        KeyPair jwtKeys = TestKeys.EC_KEY_PAIR;
        return registry -> {
            registry.add(
                    "floorlight.security.jwt.signing-key",
                    () -> base64(jwtKeys.getPrivate().getEncoded()));
            registry.add(
                    "floorlight.security.jwt.public-key",
                    () -> base64(jwtKeys.getPublic().getEncoded()));
            registry.add("floorlight.security.field-encryption-key", () -> TestKeys.FIELD_ENCRYPTION_KEY);
            registry.add("floorlight.security.email-lookup-key", () -> TestKeys.EMAIL_LOOKUP_KEY);
            registry.add("floorlight.security.audit-chain-key", () -> TestKeys.AUDIT_CHAIN_KEY);
            registry.add("floorlight.demo.accounts-password", () -> TestKeys.DEMO_ACCOUNTS_PASSWORD);
            registry.add("floorlight.security.internal-api-token", () -> TestKeys.INTERNAL_API_TOKEN);
        };
    }

    private static String base64(byte[] bytes) {
        return Base64.getEncoder().encodeToString(bytes);
    }

    /** Clés tirées au hasard une fois par exécution des tests, partagées par tous les contextes Spring. */
    public static final class TestKeys {

        public static final KeyPair EC_KEY_PAIR = generateEcKeyPair();
        public static final String FIELD_ENCRYPTION_KEY = randomKey();
        public static final String EMAIL_LOOKUP_KEY = randomKey();
        public static final String AUDIT_CHAIN_KEY = randomKey();
        public static final String DEMO_ACCOUNTS_PASSWORD = "phrase de passe des tests " + randomKey();
        public static final String INTERNAL_API_TOKEN = randomKey();

        private TestKeys() {}

        private static String randomKey() {
            byte[] key = new byte[SECRET_KEY_BYTES];
            new SecureRandom().nextBytes(key);
            return base64(key);
        }

        public static KeyPair generateEcKeyPair() {
            try {
                KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
                generator.initialize(new ECGenParameterSpec("secp256r1"));
                return generator.generateKeyPair();
            } catch (GeneralSecurityException exception) {
                throw new IllegalStateException(exception);
            }
        }
    }
}

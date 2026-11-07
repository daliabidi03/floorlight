package tn.esprit.floorlight.support;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import tn.esprit.floorlight.TestcontainersConfiguration;

/**
 * core-api démarré en entier sur un vrai PostgreSQL (Testcontainers), avec les clés de test, l'horloge
 * réglable et les e-mails enregistrés en mémoire. Toutes les classes annotées partagent le même
 * contexte Spring : la base démarre une seule fois.
 */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@SpringBootTest(properties = {"floorlight.reports.schedule=-", "floorlight.live-strategies.schedule=-"})
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
public @interface IntegrationTest {}

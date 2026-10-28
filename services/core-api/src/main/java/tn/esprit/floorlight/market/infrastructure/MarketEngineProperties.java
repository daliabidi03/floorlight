package tn.esprit.floorlight.market.infrastructure;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Appels internes à market-engine (ADR-002 D10) : adresse sur le réseau Docker et délais.
 *
 * @param url adresse interne, ex. {@code http://market-engine:8000}
 * @param connectTimeout délai de connexion (2 s)
 * @param readTimeout délai de réponse (5 s) : au-delà, la réponse est abandonnée
 */
@ConfigurationProperties("floorlight.market-engine")
public record MarketEngineProperties(String url, Duration connectTimeout, Duration readTimeout) {}

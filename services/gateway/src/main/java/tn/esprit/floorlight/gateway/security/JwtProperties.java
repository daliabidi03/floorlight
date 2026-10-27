package tn.esprit.floorlight.gateway.security;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Règles de vérification du jeton d'accès émis par core-api (ADR-005 §1). Valeurs dans
 * application.yml.
 *
 * @param jwksUri adresse interne des clés publiques de core-api (JWKS)
 * @param issuer valeur attendue du claim {@code iss}
 * @param audience valeur que le claim {@code aud} doit contenir
 * @param clockSkew tolérance d'horloge sur {@code exp} et {@code nbf}
 * @param jwksTimeout délai maximal pour joindre core-api quand le gateway lit les clés
 */
@ConfigurationProperties("floorlight.jwt")
public record JwtProperties(String jwksUri, String issuer, String audience, Duration clockSkew, Duration jwksTimeout) {}

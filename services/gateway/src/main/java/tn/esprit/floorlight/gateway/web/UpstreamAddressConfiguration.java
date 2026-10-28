package tn.esprit.floorlight.gateway.web;

import java.time.Duration;
import org.springframework.cloud.gateway.config.HttpClientCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Adresse des services relue souvent (constaté le 28/10/2026). Quand Docker recrée un conteneur
 * (task up après une modification), son adresse IP change. Le résolveur DNS de Netty gardait la
 * réponse pendant toute sa durée de vie, 600 s avec le DNS de Docker : le gateway appelait encore
 * l'ancienne adresse et répondait « 503 service indisponible » pendant jusqu'à 10 minutes.
 *
 * <p>La durée de vie est bornée à quelques secondes : un service recréé est retrouvé presque
 * aussitôt. Les connexions déjà ouvertes restent réutilisées : pas de requête DNS à chaque appel.
 */
@Configuration(proxyBeanMethods = false)
public class UpstreamAddressConfiguration {

    /** Durée maximale pendant laquelle une adresse résolue est réutilisée sans redemander au DNS. */
    public static final Duration DNS_CACHE_MAX_TIME_TO_LIVE = Duration.ofSeconds(5);

    @Bean
    HttpClientCustomizer shortLivedUpstreamAddresses() {
        return httpClient -> httpClient.resolver(resolver -> resolver.cacheMaxTimeToLive(DNS_CACHE_MAX_TIME_TO_LIVE));
    }
}

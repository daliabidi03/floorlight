package tn.esprit.floorlight.gateway.ratelimit;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;

/**
 * Quotas et clés utilisés par le filtre RequestRateLimiter des routes (application.yml), compteurs
 * dans Redis. Chaque route nomme explicitement son quota et sa clé ; {@code @Primary} désigne
 * seulement les valeurs par défaut qu'exige Spring Cloud Gateway.
 */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(RateLimitProperties.class)
public class RateLimitConfiguration {

    @Bean
    SharedQuotaRateLimiter authRateLimiter(RateLimitProperties properties) {
        return new SharedQuotaRateLimiter("auth", properties.auth());
    }

    @Bean
    @Primary
    SharedQuotaRateLimiter apiRateLimiter(RateLimitProperties properties) {
        return new SharedQuotaRateLimiter("api", properties.api());
    }

    @Bean
    ClientAddressKeyResolver clientAddressKeyResolver() {
        return new ClientAddressKeyResolver();
    }

    @Bean
    @Primary
    UserOrClientAddressKeyResolver userOrClientAddressKeyResolver(ClientAddressKeyResolver clientAddressKeyResolver) {
        return new UserOrClientAddressKeyResolver(clientAddressKeyResolver);
    }
}

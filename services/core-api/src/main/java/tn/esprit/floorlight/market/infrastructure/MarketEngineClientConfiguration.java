package tn.esprit.floorlight.market.infrastructure;

import java.net.http.HttpClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/** Client HTTP des appels internes à market-engine, avec le jeton de service (ADR-002 D10). */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(MarketEngineProperties.class)
class MarketEngineClientConfiguration {

    @Bean
    RestClient marketEngineRestClient(
            MarketEngineProperties properties,
            @Value("${floorlight.security.internal-api-token:}") String internalApiToken) {
        // HTTP/1.1 : sans cela, le client du JDK tente de passer en HTTP/2 (« Upgrade: h2c ») et
        // uvicorn, côté market-engine, reçoit alors un corps de requête vide
        HttpClient httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(properties.connectTimeout())
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(properties.readTimeout());
        return RestClient.builder()
                .baseUrl(properties.url())
                .requestFactory(requestFactory)
                .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + internalApiToken)
                .build();
    }
}

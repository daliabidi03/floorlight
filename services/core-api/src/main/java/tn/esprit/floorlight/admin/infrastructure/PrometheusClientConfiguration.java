package tn.esprit.floorlight.admin.infrastructure;

import java.net.http.HttpClient;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * Client HTTP de l'API de Prometheus, sur le réseau Docker interne (ADM-12). Délais courts : la
 * supervision dit « mesures indisponibles » plutôt que d'attendre.
 */
@Configuration(proxyBeanMethods = false)
class PrometheusClientConfiguration {

    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(1);
    private static final Duration READ_TIMEOUT = Duration.ofSeconds(2);

    @Bean
    RestClient prometheusRestClient(
            @Value("${floorlight.supervision.prometheus-url:http://prometheus:9090}") String prometheusUrl) {
        HttpClient httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(CONNECT_TIMEOUT)
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(READ_TIMEOUT);
        return RestClient.builder()
                .baseUrl(prometheusUrl)
                .requestFactory(requestFactory)
                .build();
    }
}

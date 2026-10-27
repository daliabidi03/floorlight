package tn.esprit.floorlight.gateway.security;

import io.netty.channel.ChannelOption;
import java.util.List;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.cloud.gateway.config.GlobalCorsProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.reactive.ReactorClientHttpConnector;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwtAudienceValidator;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusReactiveJwtDecoder;
import org.springframework.security.oauth2.jwt.ReactiveJwtDecoder;
import org.springframework.security.oauth2.server.resource.web.server.authentication.ServerBearerTokenAuthenticationConverter;
import org.springframework.security.web.server.SecurityWebFilterChain;
import org.springframework.security.web.server.context.NoOpServerSecurityContextRepository;
import org.springframework.security.web.server.header.ReferrerPolicyServerHttpHeadersWriter.ReferrerPolicy;
import org.springframework.security.web.server.header.StaticServerHttpHeadersWriter;
import org.springframework.security.web.server.header.XFrameOptionsServerHttpHeadersWriter.Mode;
import org.springframework.security.web.server.savedrequest.NoOpServerRequestCache;
import org.springframework.web.cors.reactive.CorsConfigurationSource;
import org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.netty.http.client.HttpClient;

/**
 * Sécurité du gateway (SEC-01, SEC-06, ADR-005 §6) : toute route {@code /api/v1/**} exige un JWT
 * valide, sauf la liste de {@link PublicRoutes}. Le gateway est sans état : ni session, ni cookie,
 * ni CSRF (le jeton voyage dans l'en-tête Authorization, qu'un site tiers ne peut pas ajouter).
 */
@Configuration(proxyBeanMethods = false)
@EnableWebFluxSecurity
@EnableConfigurationProperties(JwtProperties.class)
public class SecurityConfiguration {

    private static final String PROTECTED_API = "/api/v1/**";

    /** Les réponses du gateway sont du JSON : rien à charger, rien à afficher dans un cadre. */
    private static final String API_CONTENT_SECURITY_POLICY = "default-src 'none'; frame-ancestors 'none'";

    @Bean
    SecurityWebFilterChain securityWebFilterChain(
            ServerHttpSecurity http,
            ReactiveJwtDecoder jwtDecoder,
            GlobalCorsProperties globalCorsProperties,
            AuthenticationErrorResponder authenticationErrorResponder) {
        return http.csrf(ServerHttpSecurity.CsrfSpec::disable)
                .httpBasic(ServerHttpSecurity.HttpBasicSpec::disable)
                .formLogin(ServerHttpSecurity.FormLoginSpec::disable)
                .logout(ServerHttpSecurity.LogoutSpec::disable)
                .securityContextRepository(NoOpServerSecurityContextRepository.getInstance())
                .requestCache(cache -> cache.requestCache(NoOpServerRequestCache.getInstance()))
                // CORS appliqué ici, avant l'authentification : un 401 ou un 429 reste lisible
                // par l'interface web. Même configuration que les routes (application.yml).
                .cors(cors -> cors.configurationSource(corsConfigurationSource(globalCorsProperties)))
                .headers(SecurityConfiguration::securityHeaders)
                .authorizeExchange(exchanges -> exchanges
                        .matchers(PublicRoutes.MATCHER)
                        .permitAll()
                        .pathMatchers(PROTECTED_API)
                        .authenticated()
                        // Hors de /api/v1 et /ws, aucune route n'existe : le gateway répond 404
                        // (dont /internal/**). Le port de gestion (santé, métriques) passe aussi ici.
                        .anyExchange()
                        .permitAll())
                .oauth2ResourceServer(resourceServer -> resourceServer
                        .bearerTokenConverter(
                                PublicRoutes.ignoringPublicRoutes(new ServerBearerTokenAuthenticationConverter()))
                        .jwt(jwt -> jwt.jwtDecoder(jwtDecoder))
                        .authenticationEntryPoint(authenticationErrorResponder)
                        .authenticationFailureHandler(authenticationErrorResponder))
                .exceptionHandling(exceptions -> exceptions.authenticationEntryPoint(authenticationErrorResponder))
                .build();
    }

    /**
     * Vérifie la signature ES256 avec les clés publiques de core-api (JWKS), lues au premier jeton
     * reçu (le gateway démarre même si core-api n'est pas prêt), gardées en cache et relues quand
     * un jeton annonce un identifiant de clé ({@code kid}) inconnu. Vérifie ensuite {@code exp} et
     * {@code nbf} (avec tolérance d'horloge), {@code iss} et {@code aud}.
     */
    @Bean
    ReactiveJwtDecoder jwtDecoder(JwtProperties properties) {
        NimbusReactiveJwtDecoder decoder = NimbusReactiveJwtDecoder.withJwkSetUri(properties.jwksUri())
                .jwsAlgorithm(SignatureAlgorithm.ES256)
                .webClient(jwksWebClient(properties))
                .build();
        JwtTimestampValidator timestampValidator = new JwtTimestampValidator(properties.clockSkew());
        timestampValidator.setAllowEmptyExpiryClaim(false);
        decoder.setJwtValidator(JwtValidators.createDefaultWithValidators(List.of(
                timestampValidator,
                new JwtIssuerValidator(properties.issuer()),
                new JwtAudienceValidator(properties.audience()))));
        // Clés illisibles (core-api arrêté) : Spring Security signale une IllegalStateException.
        // Une JwtException (et non BadJwtException) devient AuthenticationServiceException : 503.
        return token -> decoder.decode(token)
                .onErrorMap(
                        IllegalStateException.class,
                        error -> new JwtException("Clés publiques de core-api (JWKS) injoignables", error));
    }

    private static WebClient jwksWebClient(JwtProperties properties) {
        HttpClient httpClient = HttpClient.create()
                .option(
                        ChannelOption.CONNECT_TIMEOUT_MILLIS,
                        Math.toIntExact(properties.jwksTimeout().toMillis()))
                .responseTimeout(properties.jwksTimeout());
        return WebClient.builder()
                .clientConnector(new ReactorClientHttpConnector(httpClient))
                .build();
    }

    private static CorsConfigurationSource corsConfigurationSource(GlobalCorsProperties globalCorsProperties) {
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.setCorsConfigurations(globalCorsProperties.getCorsConfigurations());
        return source;
    }

    /**
     * En-têtes de sécurité sur toutes les réponses, y compris 401, 404 et 429 (ajoutés seulement si
     * le service appelé ne les a pas déjà mis : jamais de doublon). Spring Security ajoute aussi
     * {@code Cache-Control: no-store} et {@code X-XSS-Protection: 0} ; {@code Strict-Transport-Security}
     * n'est envoyé que sur HTTPS, donc jamais en développement (ADR-005 §3).
     */
    private static void securityHeaders(ServerHttpSecurity.HeaderSpec headers) {
        headers.frameOptions(frameOptions -> frameOptions.mode(Mode.DENY))
                .contentSecurityPolicy(policy -> policy.policyDirectives(API_CONTENT_SECURITY_POLICY))
                .referrerPolicy(referrer -> referrer.policy(ReferrerPolicy.NO_REFERRER))
                .writer(StaticServerHttpHeadersWriter.builder()
                        .header("X-Permitted-Cross-Domain-Policies", "none")
                        .build())
                .writer(StaticServerHttpHeadersWriter.builder()
                        .header("X-Download-Options", "noopen")
                        .build());
    }
}

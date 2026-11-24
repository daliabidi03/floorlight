package tn.esprit.floorlight.shared.infrastructure.security;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.servlet.HandlerExceptionResolver;

/**
 * Sécurité de core-api (SEC-02, SEC-06, ADR-005) : chaque requête /api/v1/** exige un jeton d'accès
 * valide, sauf les routes publiques ci-dessous ; les permissions fines sont vérifiées par
 * {@code @PreAuthorize} sur chaque méthode. Le serveur ne garde aucune session (API sans état).
 */
@Configuration
@EnableMethodSecurity
public class SecurityConfiguration {

    /** Routes accessibles sans jeton. Toute autre route /api/v1/** exige une authentification. */
    static final List<String> PUBLIC_PATHS = List.of(
            "/api/v1/auth/**",
            "/api/v1/health",
            "/api/v1/platform/info",
            // Glossaire : les pages publiques ont aussi leurs bulles « C'est quoi ? » (EXT-08)
            "/api/v1/glossary",
            // Démonstrations de la page d'accueil : sans état, sans donnée de personne (ADR-015)
            "/api/v1/public/**",
            // Poignée de main WebSocket : le jeton arrive ensuite dans la trame STOMP CONNECT,
            // vérifiée par StompAuthorizationInterceptor (ADR-002 D4)
            "/ws",
            // Réseau Docker uniquement : jamais routé par le gateway (ADR-002 D2)
            "/internal/v1/auth/jwks",
            "/internal/v1/demo-accounts",
            // Portefeuilles d'exemple de task seed : en développement seulement, comme la ligne au-dessus
            "/internal/v1/example-portfolios",
            // Retrait d'un portefeuille d'exemple aux chiffres douteux (ADR-107 D4) : même règle
            "/internal/v1/example-portfolios/*/retirement",
            // Actions d'audit des autres services : jeton de service vérifié par le contrôleur
            "/internal/v1/audit-events",
            "/internal/v1/portfolios/*/holdings",
            "/actuator/**",
            "/v3/api-docs/**",
            "/swagger-ui/**",
            "/swagger-ui.html",
            "/error");

    private static final String PERMISSIONS_CLAIM = "permissions";
    private static final String ROLES_CLAIM = "roles";
    private static final String ROLE_PREFIX = "ROLE_";

    @Bean
    SecurityFilterChain apiSecurityFilterChain(
            HttpSecurity http, @Qualifier("handlerExceptionResolver") HandlerExceptionResolver exceptionResolver)
            throws Exception {
        RequestMatcher publicPaths = publicPathsMatcher();
        // Les refus de Spring Security passent par ApiExceptionHandler : même format d'erreur partout
        ProblemResponses problemResponses = new ProblemResponses(exceptionResolver);
        http.csrf(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(authorize -> authorize
                        .requestMatchers(publicPaths)
                        .permitAll()
                        .requestMatchers(
                                PathPatternRequestMatcher.withDefaults().matcher("/api/v1/**"))
                        .authenticated()
                        .anyRequest()
                        .denyAll())
                .oauth2ResourceServer(resourceServer -> resourceServer
                        .bearerTokenResolver(ignoringPublicPaths(publicPaths))
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(permissionsAndRolesConverter()))
                        .authenticationEntryPoint(problemResponses)
                        .accessDeniedHandler(problemResponses))
                .exceptionHandling(exceptions ->
                        exceptions.authenticationEntryPoint(problemResponses).accessDeniedHandler(problemResponses));
        return http.build();
    }

    static RequestMatcher publicPathsMatcher() {
        List<RequestMatcher> matchers = PUBLIC_PATHS.stream()
                .map(path -> (RequestMatcher)
                        PathPatternRequestMatcher.withDefaults().matcher(path))
                .toList();
        return new OrRequestMatcher(matchers);
    }

    /**
     * Sur une route publique, un jeton expiré envoyé par le navigateur est ignoré : c'est justement
     * le cas de l'appel à /api/v1/auth/refresh.
     */
    private static BearerTokenResolver ignoringPublicPaths(RequestMatcher publicPaths) {
        DefaultBearerTokenResolver delegate = new DefaultBearerTokenResolver();
        return request -> publicPaths.matches(request) ? null : delegate.resolve(request);
    }

    /** Claims du jeton → autorités : chaque permission telle quelle, chaque rôle préfixé par ROLE_. */
    private static JwtAuthenticationConverter permissionsAndRolesConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(SecurityConfiguration::authoritiesOf);
        return converter;
    }

    public static Collection<GrantedAuthority> authoritiesOf(Jwt jwt) {
        List<GrantedAuthority> authorities = new ArrayList<>();
        List<String> permissions = jwt.getClaimAsStringList(PERMISSIONS_CLAIM);
        if (permissions != null) {
            permissions.forEach(permission -> authorities.add(new SimpleGrantedAuthority(permission)));
        }
        List<String> roles = jwt.getClaimAsStringList(ROLES_CLAIM);
        if (roles != null) {
            roles.forEach(role -> authorities.add(new SimpleGrantedAuthority(ROLE_PREFIX + role)));
        }
        return authorities;
    }
}

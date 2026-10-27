package tn.esprit.floorlight.gateway.ratelimit;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.InetSocketAddress;
import java.security.Principal;
import org.junit.jupiter.api.Test;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

class RateLimitKeyResolversTest {

    /** Adresse de la connexion TCP : celle du Nginx du conteneur web. */
    private static final InetSocketAddress PROXY_CONNECTION = new InetSocketAddress("172.18.0.9", 51234);

    private final ClientAddressKeyResolver clientAddressKeyResolver = new ClientAddressKeyResolver();
    private final UserOrClientAddressKeyResolver userOrClientAddressKeyResolver =
            new UserOrClientAddressKeyResolver(clientAddressKeyResolver);

    private static MockServerWebExchange requestForwardedFor(String forwardedFor) {
        return MockServerWebExchange.from(MockServerHttpRequest.get("/api/v1/orders")
                .remoteAddress(PROXY_CONNECTION)
                .header("X-Forwarded-For", forwardedFor));
    }

    private static ServerWebExchange withPrincipal(ServerWebExchange exchange, Principal principal) {
        return exchange.mutate().principal(Mono.just(principal)).build();
    }

    @Test
    void trustsOnlyTheAddressAddedByNginx() {
        // Nginx ajoute l'adresse qu'il voit à la fin ; le début vient du client et peut être faux.
        MockServerWebExchange exchange = requestForwardedFor("6.6.6.6, 203.0.113.7");

        assertThat(clientAddressKeyResolver.resolve(exchange).block()).isEqualTo("ip:203.0.113.7");
    }

    @Test
    void usesTheConnectionAddressWhenThereIsNoProxyHeader() {
        MockServerWebExchange exchange = MockServerWebExchange.from(
                MockServerHttpRequest.get("/api/v1/health").remoteAddress(PROXY_CONNECTION));

        assertThat(clientAddressKeyResolver.resolve(exchange).block()).isEqualTo("ip:172.18.0.9");
    }

    @Test
    void identifiesAnAuthenticatedUserByTheSubjectOfTheToken() {
        Jwt jwt = Jwt.withTokenValue("jeton")
                .header("alg", "ES256")
                .subject("5f0c1a36-2b8e-4a53-9a4e-0d6f3c1b2a77")
                .build();
        ServerWebExchange exchange = withPrincipal(requestForwardedFor("203.0.113.7"), new JwtAuthenticationToken(jwt));

        assertThat(userOrClientAddressKeyResolver.resolve(exchange).block())
                .isEqualTo("user:5f0c1a36-2b8e-4a53-9a4e-0d6f3c1b2a77");
    }

    @Test
    void identifiesAVisitorWithoutTokenByAddress() {
        MockServerWebExchange exchange = requestForwardedFor("203.0.113.7");

        assertThat(userOrClientAddressKeyResolver.resolve(exchange).block()).isEqualTo("ip:203.0.113.7");
    }

    @Test
    void ignoresAPrincipalThatDoesNotComeFromAVerifiedToken() {
        ServerWebExchange exchange =
                withPrincipal(requestForwardedFor("203.0.113.7"), new TestingAuthenticationToken("anonyme", ""));

        assertThat(userOrClientAddressKeyResolver.resolve(exchange).block()).isEqualTo("ip:203.0.113.7");
    }
}

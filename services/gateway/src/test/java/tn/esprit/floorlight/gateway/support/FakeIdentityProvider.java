package tn.esprit.floorlight.gateway.support;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.ECDSASigner;
import com.nimbusds.jose.jwk.Curve;
import com.nimbusds.jose.jwk.ECKey;
import com.nimbusds.jose.jwk.JWK;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.gen.ECKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.DynamicPropertyRegistry;
import reactor.core.publisher.Mono;
import reactor.netty.DisposableServer;
import reactor.netty.http.server.HttpServer;

/**
 * Joue le rôle de core-api pour les jetons (ADR-005 §1) : une paire de clés EC P-256 générée pour
 * le test, la clé publique servie en JWKS par un petit serveur local, et des jetons ES256 signés
 * comme core-api les signe.
 */
public final class FakeIdentityProvider {

    public static final String ISSUER = "floorlight-core-api";
    public static final String AUDIENCE = "floorlight";
    public static final String JWKS_PATH = "/internal/v1/auth/jwks";

    private static final Duration ACCESS_TOKEN_LIFETIME = Duration.ofMinutes(15);

    private final List<ECKey> publishedKeys = new CopyOnWriteArrayList<>();
    private final AtomicInteger jwksRequestCount = new AtomicInteger();
    private final DisposableServer jwksServer;
    private volatile ECKey signingKey;

    private FakeIdentityProvider() {
        signingKey = newSigningKey();
        publishedKeys.add(signingKey);
        jwksServer = HttpServer.create()
                .host(FakeServices.LOOPBACK)
                .port(0)
                .route(routes -> routes.get(JWKS_PATH, (request, response) -> {
                    jwksRequestCount.incrementAndGet();
                    return response.header(HttpHeaders.CONTENT_TYPE, "application/json")
                            .sendString(Mono.fromSupplier(this::publicKeysAsJwks));
                }))
                .bindNow();
    }

    public static FakeIdentityProvider start() {
        return new FakeIdentityProvider();
    }

    public void registerJwksUri(DynamicPropertyRegistry registry) {
        registry.add("JWKS_URI", () -> "http://" + FakeServices.LOOPBACK + ":" + jwksServer.port() + JWKS_PATH);
    }

    /** Nombre de fois où le gateway a lu les clés publiques. */
    public int jwksRequestCount() {
        return jwksRequestCount.get();
    }

    public ECKey signingKey() {
        return signingKey;
    }

    /** Comme une rotation de clé dans core-api : nouvelle clé publiée, puis utilisée pour signer. */
    public void rotateSigningKey() {
        ECKey newKey = newSigningKey();
        publishedKeys.add(newKey);
        signingKey = newKey;
    }

    /** Jeton d'accès valide pour cet utilisateur, signé par la clé courante. */
    public String accessToken(String subject) {
        return sign(validClaims(subject).build());
    }

    public String sign(JWTClaimsSet claims) {
        return signWith(signingKey, claims);
    }

    public void stop() {
        jwksServer.disposeNow();
    }

    /** Contenu d'un jeton d'accès valide (ADR-005 §1), à modifier pour fabriquer un jeton invalide. */
    public static JWTClaimsSet.Builder validClaims(String subject) {
        return claimsIssuedAt(subject, Instant.now());
    }

    /** Contenu d'un jeton émis normalement, mais expiré depuis la durée indiquée. */
    public static JWTClaimsSet.Builder claimsExpiredSince(String subject, Duration expiredFor) {
        return claimsIssuedAt(
                subject, Instant.now().minus(ACCESS_TOKEN_LIFETIME).minus(expiredFor));
    }

    private static JWTClaimsSet.Builder claimsIssuedAt(String subject, Instant issuedAt) {
        return new JWTClaimsSet.Builder()
                .issuer(ISSUER)
                .audience(AUDIENCE)
                .subject(subject)
                .issueTime(Date.from(issuedAt))
                .expirationTime(Date.from(issuedAt.plus(ACCESS_TOKEN_LIFETIME)))
                .jwtID(UUID.randomUUID().toString())
                .claim("roles", List.of("TRADER"))
                .claim("permissions", List.of("market:read", "order:place"))
                .claim("accountType", "CLIENT");
    }

    /** Clé P-256 dont l'identifiant ({@code kid}) est son empreinte RFC 7638, comme dans core-api. */
    public static ECKey newSigningKey() {
        try {
            return new ECKeyGenerator(Curve.P_256).keyIDFromThumbprint(true).generate();
        } catch (JOSEException error) {
            throw new IllegalStateException("Génération de la clé de test impossible", error);
        }
    }

    /** Clé P-256 portant l'identifiant choisi (pour imiter une clé publiée). */
    public static ECKey newSigningKey(String keyId) {
        try {
            return new ECKeyGenerator(Curve.P_256).keyID(keyId).generate();
        } catch (JOSEException error) {
            throw new IllegalStateException("Génération de la clé de test impossible", error);
        }
    }

    public static String signWith(ECKey key, JWTClaimsSet claims) {
        JWSHeader header = new JWSHeader.Builder(JWSAlgorithm.ES256)
                .type(JOSEObjectType.JWT)
                .keyID(key.getKeyID())
                .build();
        SignedJWT token = new SignedJWT(header, claims);
        try {
            token.sign(new ECDSASigner(key));
        } catch (JOSEException error) {
            throw new IllegalStateException("Signature du jeton de test impossible", error);
        }
        return token.serialize();
    }

    private String publicKeysAsJwks() {
        List<JWK> publicKeys = publishedKeys.stream()
                .map(ECKey::toPublicJWK)
                .map(JWK.class::cast)
                .toList();
        return new JWKSet(publicKeys).toString();
    }
}

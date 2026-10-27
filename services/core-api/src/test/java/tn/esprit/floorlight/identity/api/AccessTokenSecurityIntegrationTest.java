package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.JWSSigner;
import com.nimbusds.jose.crypto.ECDSASigner;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.PlainJWT;
import com.nimbusds.jwt.SignedJWT;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.interfaces.ECPrivateKey;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.support.IntegrationTest;

/**
 * Jetons d'accès refusés (SEC-01, SEC-06) : absent, expiré, falsifié, mal signé, mauvais émetteur ou
 * destinataire. core-api revérifie chaque jeton même si le gateway l'a déjà fait (défense en profondeur).
 */
@IntegrationTest
class AccessTokenSecurityIntegrationTest {

    private static final String PROTECTED_URI = "/api/v1/me";

    @Autowired
    private MockMvcTester mockMvc;

    private static JWTClaimsSet.Builder validClaims() {
        Instant now = Instant.now();
        return new JWTClaimsSet.Builder()
                .issuer("floorlight-core-api")
                .audience("floorlight")
                .subject(UUID.randomUUID().toString())
                .issueTime(Date.from(now))
                .expirationTime(Date.from(now.plus(Duration.ofMinutes(15))))
                .jwtID(UUID.randomUUID().toString())
                .claim("roles", List.of("ADMIN"))
                .claim("permissions", List.of("user:read", "user:manage", "audit:read"))
                .claim("accountType", "COLLABORATOR");
    }

    private static String signed(JWTClaimsSet claims, KeyPair keyPair) throws JOSEException {
        return signed(claims, new ECDSASigner((ECPrivateKey) keyPair.getPrivate()), JWSAlgorithm.ES256);
    }

    private static String signed(JWTClaimsSet claims, JWSSigner signer, JWSAlgorithm algorithm) throws JOSEException {
        SignedJWT jwt = new SignedJWT(new JWSHeader(algorithm), claims);
        jwt.sign(signer);
        return jwt.serialize();
    }

    private void assertRejected(String token) {
        assertThat(mockMvc.get().uri(PROTECTED_URI).header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .hasStatus(401)
                .hasHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer")
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("UNAUTHENTICATED");
    }

    @Test
    void aRequestWithoutTokenIsRejectedWithAProblemDetail() {
        assertThat(mockMvc.get().uri(PROTECTED_URI))
                .hasStatus(401)
                .hasHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer")
                .bodyJson()
                .extractingPath("$.title")
                .isEqualTo("Non authentifié");
    }

    @Test
    void aValidTokenIsAcceptedButOnlyForAnExistingAccount() throws JOSEException {
        String token = signed(validClaims().build(), TestKeys.EC_KEY_PAIR);

        // Signature valide, mais l'utilisateur n'existe pas en base : le profil est introuvable
        assertThat(mockMvc.get().uri(PROTECTED_URI).header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .hasStatus(404);
    }

    @Test
    void anExpiredTokenIsRejected() throws JOSEException {
        Instant longAgo = Instant.now().minus(Duration.ofHours(1));
        assertRejected(signed(
                validClaims()
                        .issueTime(Date.from(longAgo))
                        .expirationTime(Date.from(longAgo.plus(Duration.ofMinutes(15))))
                        .build(),
                TestKeys.EC_KEY_PAIR));
    }

    @Test
    void aTokenSignedWithAnotherKeyIsRejected() throws JOSEException {
        assertRejected(signed(validClaims().build(), TestKeys.generateEcKeyPair()));
    }

    @Test
    void aTokenWhosePermissionsWereEditedIsRejected() throws JOSEException {
        String[] parts = signed(
                        validClaims()
                                .claim("permissions", List.of("market:read"))
                                .build(),
                        TestKeys.EC_KEY_PAIR)
                .split("\\.");
        String forgedPayload = Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(validClaims().build().toString().getBytes(StandardCharsets.UTF_8));

        assertRejected(parts[0] + "." + forgedPayload + "." + parts[2]);
    }

    @Test
    void anUnsignedTokenIsRejected() {
        assertRejected(new PlainJWT(validClaims().build()).serialize());
    }

    @Test
    void anHs256TokenSignedWithThePublicKeyIsRejected() throws JOSEException {
        // Attaque par confusion d'algorithme : la clé publique utilisée comme secret HMAC
        byte[] publicKey = TestKeys.EC_KEY_PAIR.getPublic().getEncoded();
        assertRejected(signed(validClaims().build(), new MACSigner(publicKey), JWSAlgorithm.HS256));
    }

    @Test
    void aTokenForAnotherIssuerOrAudienceIsRejected() throws JOSEException {
        assertRejected(signed(validClaims().issuer("autre-emetteur").build(), TestKeys.EC_KEY_PAIR));
        assertRejected(signed(validClaims().audience("autre-application").build(), TestKeys.EC_KEY_PAIR));
    }

    @Test
    void garbageIsRejected() {
        assertRejected("pas.un.jeton");
        assertRejected("' OR '1'='1");
    }

    @Test
    void anExpiredTokenIsIgnoredOnPublicRoutes() throws JOSEException {
        Instant longAgo = Instant.now().minus(Duration.ofHours(1));
        String expired = signed(
                validClaims()
                        .issueTime(Date.from(longAgo))
                        .expirationTime(Date.from(longAgo.plus(Duration.ofMinutes(15))))
                        .build(),
                TestKeys.EC_KEY_PAIR);

        assertThat(mockMvc.get().uri("/api/v1/health").header(HttpHeaders.AUTHORIZATION, "Bearer " + expired))
                .hasStatusOk();
    }
}

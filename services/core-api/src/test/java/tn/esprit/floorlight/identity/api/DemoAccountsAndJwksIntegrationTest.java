package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.crypto.ECDSAVerifier;
import com.nimbusds.jose.jwk.ECKey;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jwt.SignedJWT;
import java.io.UnsupportedEncodingException;
import java.text.ParseException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.json.JsonMapper;

/** Comptes de démonstration (task seed) et clé publique JWKS lue par le gateway et les services Python. */
@IntegrationTest
class DemoAccountsAndJwksIntegrationTest {

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    private ApiClient api;

    @BeforeEach
    void createClient() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
    }

    @Test
    void seedingCreatesOneAccountPerRoleOnlyOnce() {
        assertThat(mockMvc.post().uri("/internal/v1/demo-accounts")).hasStatusOk();
        MvcTestResult second = mockMvc.post().uri("/internal/v1/demo-accounts").exchange();

        assertThat(second).hasStatusOk();
        assertThat(api.body(second).get("created").size()).isZero();
        assertThat(api.body(second).get("accounts").size()).isEqualTo(8);
        for (DemoAccountsService.DemoAccount demo : DemoAccountsService.DEMO_ACCOUNTS) {
            String token =
                    api.login(demo.email(), TestKeys.DEMO_ACCOUNTS_PASSWORD).accessToken();
            assertThat(api.body(api.get("/api/v1/me", token))
                            .get("roles")
                            .get(0)
                            .asString())
                    .isEqualTo(demo.role().name());
        }
    }

    @Test
    void aSeedAccountSaysItComesWithExamplesANewClientDoesNot() {
        mockMvc.post().uri("/internal/v1/demo-accounts").exchange();
        String seeded = api.login("trader@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
        String newcomer = api.login(api.registerVerifiedClient("neuf", "Neuf"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        assertThat(api.body(api.get("/api/v1/me", seeded))
                        .get("isExampleAccount")
                        .asBoolean())
                .isTrue();
        assertThat(api.body(api.get("/api/v1/me", newcomer))
                        .get("isExampleAccount")
                        .asBoolean())
                .isFalse();
    }

    @Test
    void theJwksPublishesOnlyThePublicKeyThatVerifiesTheIssuedTokens()
            throws ParseException, JOSEException, UnsupportedEncodingException {
        String email = api.registerVerifiedClient("jwks", "Jwks");
        String accessToken = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();

        MvcTestResult jwks = mockMvc.get().uri("/internal/v1/auth/jwks").exchange();

        assertThat(jwks).hasStatusOk();
        JWKSet keySet = JWKSet.parse(jwks.getResponse().getContentAsString());
        ECKey key = (ECKey) keySet.getKeys().getFirst();
        assertThat(key.isPrivate())
                .as("la clé privée ne doit jamais être publiée")
                .isFalse();
        assertThat(key.getCurve().getName()).isEqualTo("P-256");
        SignedJWT jwt = SignedJWT.parse(accessToken);
        assertThat(jwt.getHeader().getKeyID()).isEqualTo(key.getKeyID());
        assertThat(jwt.verify(new ECDSAVerifier(key))).isTrue();
        assertThat(jwt.getJWTClaimsSet().getClaims()).doesNotContainKeys("email", "displayName");
    }
}

package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.servlet.http.Cookie;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.identity.domain.OidcIdentity;
import tn.esprit.floorlight.identity.domain.OidcProvider;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedOidcClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * La connexion avec un fournisseur OpenID Connect sur une vraie base (EXT-50, EXT-52, ADR-051) :
 * code + PKCE, cookie de liaison du navigateur, ticket d'une minute, et jamais de liaison sur une
 * adresse que le fournisseur ne dit pas vérifiée.
 */
@IntegrationTest
class SocialLoginIntegrationTest {

    private static final String CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/142.0 Safari/537.36";
    private static final String FIREFOX = "Mozilla/5.0 (Windows NT 10.0) Gecko/20100101 Firefox/145.0";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private ScriptedOidcClient provider;

    private ApiClient api;

    @BeforeEach
    void openClient() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        provider.reset();
    }

    @AfterEach
    void forget() {
        provider.reset();
    }

    /** Une demande commencée : l'adresse du fournisseur et le cookie posé dans ce navigateur. */
    private record Started(String url, Cookie binding) {}

    private Started start(String path) {
        return start(path, null);
    }

    private Started start(String path, String accessToken) {
        return start(path, accessToken, null);
    }

    private Started start(String path, String accessToken, String origin) {
        var request = mockMvc.post()
                .uri(path)
                .contentType(MediaType.APPLICATION_JSON)
                .header(TestProviderGate.HEADER, IntegrationTest.TEST_PROVIDER_KEY);
        if (origin != null) {
            // Comme l'interface : l'adresse de la page ; l'en-tête Origin, lui, est réécrit par un tunnel
            request = request.header("X-Floorlight-Page-Origin", origin);
        }
        if (accessToken != null) {
            request = request.header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken);
        }
        MvcTestResult result = request.exchange();
        assertThat(result).hasStatusOk();
        Cookie binding = result.getResponse().getCookie(SocialLoginController.BINDING_COOKIE);
        assertThat(binding).as("cookie de liaison").isNotNull();
        assertThat(binding.isHttpOnly()).isTrue();
        assertThat(binding.getSecure()).isTrue();
        return new Started(api.body(result).get("authorizationUrl").asString(), binding);
    }

    /** Le retour du fournisseur, puis le fragment de la page de Floorlight où il renvoie. */
    private Map<String, String> callback(String providerCode, String code, String url, Cookie binding) {
        String state = queryOf(url).get("state");
        var request = mockMvc.get()
                .uri("/api/v1/auth/oidc/{provider}/callback?code={code}&state={state}", providerCode, code, state);
        if (binding != null) {
            request = request.cookie(binding);
        }
        MvcTestResult result = request.exchange();
        assertThat(result).hasStatus(302);
        String location = result.getResponse().getHeader(HttpHeaders.LOCATION);
        // Relative : le navigateur reste sur l'adresse (site local ou tunnel) où il est revenu
        assertThat(location).startsWith("/auth/social#");
        return pairsOf(location.substring(location.indexOf('#') + 1));
    }

    private static Map<String, String> queryOf(String url) {
        return pairsOf(url.substring(url.indexOf('?') + 1));
    }

    private static Map<String, String> pairsOf(String text) {
        return Arrays.stream(text.split("&"))
                .map(pair -> pair.split("=", 2))
                .collect(Collectors.toMap(pair -> pair[0], pair -> URLDecoder.decode(pair[1], StandardCharsets.UTF_8)));
    }

    private MvcTestResult complete(String ticket, String userAgent) {
        return mockMvc.post()
                .uri("/api/v1/auth/oidc/complete")
                .contentType(MediaType.APPLICATION_JSON)
                .header(HttpHeaders.USER_AGENT, userAgent)
                .content(api.json(Map.of("ticket", ticket)))
                .exchange();
    }

    private static OidcIdentity identity(OidcProvider provider, String email, boolean isVerified) {
        return new OidcIdentity(provider, "sujet-" + UUID.randomUUID(), email, isVerified, "Joueur Social");
    }

    private String codesOf(JsonNode providers) {
        StringBuilder codes = new StringBuilder();
        for (JsonNode provider : providers) {
            codes.append(provider.get("code").asString())
                    .append(provider.get("isEnabled").asBoolean() ? "+" : "-")
                    .append(' ');
        }
        return codes.toString().strip();
    }

    @Test
    void theFourButtonsAreAlwaysListedAndTheTestProviderOnlyWithTheTestKey() {
        // Google sans clés : listé, non activé ; le fournisseur de test, caché au public
        MvcTestResult forPublic =
                mockMvc.get().uri("/api/v1/auth/oidc/providers").exchange();
        assertThat(codesOf(api.body(forPublic))).isEqualTo("google- microsoft+ facebook+ x+");
        MvcTestResult forTests = mockMvc.get()
                .uri("/api/v1/auth/oidc/providers")
                .header(TestProviderGate.HEADER, IntegrationTest.TEST_PROVIDER_KEY)
                .exchange();
        assertThat(codesOf(api.body(forTests))).isEqualTo("google- microsoft+ facebook+ x+ test+");

        MvcTestResult hidden = mockMvc.post()
                .uri("/api/v1/auth/oidc/test/start")
                .header(TestProviderGate.HEADER, "mauvaise-cle")
                .exchange();
        assertThat(hidden).hasStatus(404);
        MvcTestResult notActivated =
                mockMvc.post().uri("/api/v1/auth/oidc/google/start").exchange();
        assertThat(notActivated).hasStatus(404);
        assertThat(api.body(notActivated).get("detail").asString())
                .isEqualTo("Ce fournisseur n'est pas encore activé.");
    }

    @Test
    void withoutAnAddressFromXThePersonTypesOneAndConfirmsItByEmailOnce() {
        String email = ApiClient.uniqueEmail("social-x");
        Started started = start("/api/v1/auth/oidc/x/start");

        Map<String, String> returned = callback(
                "x",
                provider.approve(started.url(), identity(OidcProvider.X, null, false)),
                started.url(),
                started.binding());

        assertThat(returned).containsEntry("outcome", "email-needed").doesNotContainKey("ticket");
        Map<String, String> body = Map.of("request", returned.get("request"), "email", email);
        MvcTestResult answered = api.post("/api/v1/auth/oidc/email", body);
        assertThat(answered).hasStatusOk();
        assertThat(api.body(answered).get("outcome").asString()).isEqualTo("account-pending");
        // L'adresse saisie n'est jamais tenue pour vérifiée : le lien part à cette adresse
        assertThat(mailer.last("EMAIL_VERIFICATION", email)).isPresent();
        // Une seule utilisation
        assertThat(api.post("/api/v1/auth/oidc/email", body)).hasStatus(400);
    }

    @Test
    void aLoginStartedFromAPermittedTunnelReturnsToTheTunnelAndAnUnknownOriginToTheDefaultAddress() {
        String email = ApiClient.uniqueEmail("social-tunnel");
        Started fromTunnel = start("/api/v1/auth/oidc/test/start", null, ScriptedOidcClient.TUNNEL_BASE);
        Started fromElsewhere = start("/api/v1/auth/oidc/test/start", null, "https://intrus.example");

        assertThat(queryOf(fromTunnel.url()).get("redirect_uri"))
                .isEqualTo(ScriptedOidcClient.TUNNEL_BASE + "/api/v1/auth/oidc/test/callback");
        assertThat(queryOf(fromElsewhere.url()).get("redirect_uri"))
                .isEqualTo(ScriptedOidcClient.DEFAULT_BASE + "/api/v1/auth/oidc/test/callback");
        // L'échange du code reprend l'adresse du départ : le fournisseur joué refuse toute autre
        Map<String, String> returned = callback(
                "test",
                provider.approve(fromTunnel.url(), identity(OidcProvider.TEST, email, true)),
                fromTunnel.url(),
                fromTunnel.binding());
        assertThat(returned).containsKey("ticket");
        assertThat(complete(returned.get("ticket"), "Mozilla/5.0 Chrome/131.0")).hasStatusOk();
    }

    @Test
    void anAddressTypedAfterXForAnExistingAccountIsLinkedOnlyAfterTheHoldersConfirmation() {
        String email = api.registerVerifiedClient("social-x-existant", "Compte existant");
        Started started = start("/api/v1/auth/oidc/x/start");
        Map<String, String> returned = callback(
                "x",
                provider.approve(started.url(), identity(OidcProvider.X, null, false)),
                started.url(),
                started.binding());

        MvcTestResult answered =
                api.post("/api/v1/auth/oidc/email", Map.of("request", returned.get("request"), "email", email));

        assertThat(api.body(answered).get("outcome").asString()).isEqualTo("link-pending");
        assertThat(mailer.last("ACCOUNT_LINK_CONFIRMATION", email)).isPresent();
    }

    @Test
    void anAddressFromFacebookIsConfirmedByEmailBeforeTheAccountOpens() {
        String email = ApiClient.uniqueEmail("social-facebook");
        Started started = start("/api/v1/auth/oidc/facebook/start");

        Map<String, String> returned = callback(
                "facebook",
                provider.approve(started.url(), identity(OidcProvider.FACEBOOK, email, false)),
                started.url(),
                started.binding());

        assertThat(returned).containsEntry("outcome", "account-pending").doesNotContainKey("ticket");
        assertThat(mailer.last("EMAIL_VERIFICATION", email)).isPresent();
    }

    @Test
    void aNewPersonWithAVerifiedAddressGetsATraderAccountAndASession() {
        String email = ApiClient.uniqueEmail("social-neuf");
        Started started = start("/api/v1/auth/oidc/test/start");
        // Le fournisseur ne voit que l'empreinte S256 du vérificateur
        assertThat(queryOf(started.url()).get("code_challenge")).hasSize(43);
        String code = provider.approve(started.url(), identity(OidcProvider.TEST, email, true));

        Map<String, String> returned = callback("test", code, started.url(), started.binding());

        assertThat(returned).containsKey("ticket");
        MvcTestResult session = complete(returned.get("ticket"), CHROME);
        assertThat(session).hasStatusOk();
        assertThat(api.body(session).get("status").asString()).isEqualTo("AUTHENTICATED");
        assertThat(session.getResponse().getCookie(ApiClient.REFRESH_COOKIE)).isNotNull();
        String accessToken = api.body(session).get("accessToken").asString();
        JsonNode me = api.body(api.get("/api/v1/me", accessToken));
        assertThat(me.get("roles").toString()).contains("TRADER");
        assertThat(me.get("displayName").asString()).isEqualTo("Joueur Social");
        JsonNode links = api.body(api.get("/api/v1/me/external-identities", accessToken));
        assertThat(links.get(0).get("provider").asString()).isEqualTo("test");
        assertThat(links.get(0).get("status").asString()).isEqualTo("ACTIVE");
        // Le ticket ne sert qu'une fois
        assertThat(complete(returned.get("ticket"), CHROME)).hasStatus(400);
    }

    /** Apple revient par un POST de formulaire ({@code form_post}, ADR-051 D3) : mêmes vérifications. */
    @Test
    void aFormPostedReturnLikeApplesGivesATicket() {
        Started started = start("/api/v1/auth/oidc/test/start");
        String code = provider.approve(
                started.url(), identity(OidcProvider.TEST, ApiClient.uniqueEmail("social-post"), true));

        MvcTestResult result = mockMvc.post()
                .uri("/api/v1/auth/oidc/test/callback")
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .param("code", code)
                .param("state", queryOf(started.url()).get("state"))
                .cookie(started.binding())
                .exchange();

        assertThat(result).hasStatus(302);
        String location = result.getResponse().getHeader(HttpHeaders.LOCATION);
        assertThat(pairsOf(location.substring(location.indexOf('#') + 1))).containsKey("ticket");
    }

    @Test
    void anotherBrowserOrASecondReturnIsRefused() {
        Started started = start("/api/v1/auth/oidc/test/start");
        String code = provider.approve(started.url(), identity(OidcProvider.TEST, ApiClient.uniqueEmail("vol"), true));

        assertThat(callback("test", code, started.url(), null)).containsEntry("code", "OTHER_BROWSER");
        // La demande est consommée au premier retour, même refusé
        assertThat(callback("test", code, started.url(), started.binding())).containsEntry("code", "REQUEST_EXPIRED");
        assertThat(mockMvc.post().uri("/api/v1/auth/oidc/google/start").exchange())
                .hasStatus(404)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("OIDC_PROVIDER_UNAVAILABLE");
    }

    @Test
    void anAddressTheProviderDoesNotVouchForIsLinkedOnlyAfterTheEmailedConfirmation() {
        String email = api.registerVerifiedClient("social-existant", "Compte existant");
        OidcIdentity microsoft = identity(OidcProvider.MICROSOFT, email, false);
        Started started = start("/api/v1/auth/oidc/microsoft/start");

        Map<String, String> returned =
                callback("microsoft", provider.approve(started.url(), microsoft), started.url(), started.binding());

        assertThat(returned).containsEntry("outcome", "link-pending").doesNotContainKey("ticket");
        String token =
                mailer.last("ACCOUNT_LINK_CONFIRMATION", email).orElseThrow().token();
        String accessToken = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();
        assertThat(api.body(api.get("/api/v1/me/external-identities", accessToken))
                        .get(0)
                        .get("status")
                        .asString())
                .isEqualTo("PENDING");

        assertThat(api.post("/api/v1/auth/oidc/links/confirm", Map.of("token", token)))
                .hasStatus(204);
        assertThat(mailer.last("ACCOUNT_LINKED", email)).isPresent();
        Started again = start("/api/v1/auth/oidc/microsoft/start");
        assertThat(callback("microsoft", provider.approve(again.url(), microsoft), again.url(), again.binding()))
                .containsKey("ticket");
    }

    @Test
    void aVerifiedAddressLinksAtOnceAndWarnsTheHolder() {
        String email = api.registerVerifiedClient("social-verifie", "Compte vérifié");
        Started started = start("/api/v1/auth/oidc/test/start");

        Map<String, String> returned = callback(
                "test",
                provider.approve(started.url(), identity(OidcProvider.TEST, email, true)),
                started.url(),
                started.binding());

        assertThat(returned).containsKey("ticket");
        assertThat(mailer.last("ACCOUNT_LINKED", email)).isPresent();
    }

    @Test
    void linkingFromTheProfileIsConfirmedByEmailAndTheLastWayInCannotBeUnlinked() {
        String email = api.registerVerifiedClient("social-profil", "Profil");
        String accessToken = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();
        Started started = start("/api/v1/me/external-identities/test/start", accessToken);

        Map<String, String> returned = callback(
                "test",
                provider.approve(started.url(), identity(OidcProvider.TEST, "autre-" + email, true)),
                started.url(),
                started.binding());

        assertThat(returned).containsEntry("outcome", "link-pending");
        String token =
                mailer.last("ACCOUNT_LINK_CONFIRMATION", email).orElseThrow().token();
        assertThat(api.post("/api/v1/auth/oidc/links/confirm", Map.of("token", token)))
                .hasStatus(204);
        JsonNode link =
                api.body(api.get("/api/v1/me/external-identities", accessToken)).get(0);
        // Avec un mot de passe, délier reste possible
        assertThat(api.delete("/api/v1/me/external-identities/" + link.get("id").asString(), accessToken))
                .hasStatus(204);

        // Un compte né d'un fournisseur, sans mot de passe : sa seule liaison ne se défait pas
        Started social = start("/api/v1/auth/oidc/test/start");
        String ticket = callback(
                        "test",
                        provider.approve(
                                social.url(), identity(OidcProvider.TEST, ApiClient.uniqueEmail("seul"), true)),
                        social.url(),
                        social.binding())
                .get("ticket");
        String socialToken =
                api.body(complete(ticket, CHROME)).get("accessToken").asString();
        String onlyLink = api.body(api.get("/api/v1/me/external-identities", socialToken))
                .get(0)
                .get("id")
                .asString();
        assertThat(api.delete("/api/v1/me/external-identities/" + onlyLink, socialToken))
                .hasStatus(422)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("LAST_WAY_IN");
    }

    @Test
    void aNewAddressReplacesTheOldOneOnlyOnceConfirmedFromTheNewAddress() {
        String email = api.registerVerifiedClient("ancienne", "Changement");
        String accessToken = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();
        String newEmail = ApiClient.uniqueEmail("nouvelle");

        assertThat(api.post(
                        "/api/v1/me/email-change",
                        Map.of("newEmail", newEmail, "currentPassword", "mauvais-mot-de-passe"),
                        accessToken))
                .hasStatus(400);
        assertThat(api.post(
                        "/api/v1/me/email-change",
                        Map.of("newEmail", newEmail, "currentPassword", ApiClient.STRONG_PASSWORD),
                        accessToken))
                .hasStatus(202);
        assertThat(mailer.last("EMAIL_CHANGE_NOTICE", email)).isPresent();
        // Tant que ce n'est pas confirmé, l'ancienne adresse reste celle du compte
        api.login(email, ApiClient.STRONG_PASSWORD);

        String token =
                mailer.last("EMAIL_CHANGE_CONFIRMATION", newEmail).orElseThrow().token();
        assertThat(api.post("/api/v1/auth/email-change/confirm", Map.of("token", token)))
                .hasStatus(204);
        assertThat(api.post("/api/v1/auth/login", Map.of("email", email, "password", ApiClient.STRONG_PASSWORD)))
                .hasStatus(401);
        assertThat(api.login(newEmail, ApiClient.STRONG_PASSWORD).accessToken()).isNotBlank();
    }

    @Test
    void aLoginFromAnUnknownDeviceWarnsTheHolderButNotTheVeryFirstOne() {
        String email = api.registerVerifiedClient("appareil", "Appareil");
        MvcTestResult first = mockMvc.post()
                .uri("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .header(HttpHeaders.USER_AGENT, CHROME)
                .content(api.json(Map.of("email", email, "password", ApiClient.STRONG_PASSWORD)))
                .exchange();
        assertThat(first).hasStatusOk();
        assertThat(mailer.last("NEW_LOGIN", email)).isEmpty();

        MvcTestResult other = mockMvc.post()
                .uri("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .header(HttpHeaders.USER_AGENT, FIREFOX)
                .content(api.json(Map.of("email", email, "password", ApiClient.STRONG_PASSWORD)))
                .exchange();

        assertThat(other).hasStatusOk();
        assertThat(mailer.last("NEW_LOGIN", email)).isPresent();
    }
}

package tn.esprit.floorlight.shared.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Un trader ne lit ni ne change jamais le portefeuille d'un autre en changeant un identifiant
 * (EXT-123, test IDOR). Toutes les routes qui prennent un {@code {portfolioId}} sont appelées par un
 * voisin avec l'identifiant du portefeuille d'un autre : aucune ne répond avec succès, et le
 * portefeuille reste tel qu'il était.
 */
@IntegrationTest
class OwnershipIdorIntegrationTest {

    private static final String PORTFOLIOS = "/api/v1/portfolios";
    private static final String VARIABLE = "{portfolioId}";
    private static final int MIN_ROUTES = 15;
    private static final int FIRST_SUCCESS = 200;
    private static final int FIRST_REDIRECT = 300;
    private static final Set<Integer> REFUSALS = Set.of(403, 404);

    /** Des corps acceptés tels quels : la seule raison de refuser reste alors le propriétaire. */
    private static final Map<String, Object> BODIES = Map.of(
            "PATCH " + PORTFOLIOS + "/" + VARIABLE, Map.of("name", "Pris par le voisin"),
            "POST " + PORTFOLIOS + "/" + VARIABLE + "/visits", Map.of(),
            "POST " + PORTFOLIOS + "/" + VARIABLE + "/weekly-report", Map.of(),
            "POST " + PORTFOLIOS + "/" + VARIABLE + "/reset", Map.of());

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping mappings;

    @Test
    void noRouteLetsANeighbourReadOrChangeSomeoneElsesPortfolio() {
        ApiClient api = new ApiClient(mockMvc, jsonMapper, mailer);
        String owner = api.login(api.registerVerifiedClient("proprietaire", "Propriétaire"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        String neighbour = api.login(api.registerVerifiedClient("voisin-idor", "Voisin"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        JsonNode created = api.body(api.post(
                PORTFOLIOS, Map.of("name", "À moi", "referenceCurrency", "USD", "initialCapital", "10000"), owner));
        String portfolioId = created.get("id").asString();
        JsonNode before = api.body(api.get(PORTFOLIOS + "/" + portfolioId, owner));

        List<String> failures = new ArrayList<>();
        Set<String> routes = routesWithPortfolioId();
        for (String route : routes) {
            String[] parts = route.split(" ", 2);
            String path = parts[1].replace(VARIABLE, portfolioId)
                    .replaceAll("\\{[^}]+}", UUID.randomUUID().toString());
            Object body = BODIES.getOrDefault(route, Map.of());
            var request = mockMvc.method(HttpMethod.valueOf(parts[0]))
                    .uri(path)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + neighbour);
            if (!"GET".equals(parts[0])) {
                request = request.contentType(MediaType.APPLICATION_JSON).content(jsonMapper.writeValueAsString(body));
            }
            int status = request.exchange().getResponse().getStatus();
            boolean isSuccess = status >= FIRST_SUCCESS && status < FIRST_REDIRECT;
            boolean mustBeRefused = "GET".equals(parts[0]) || BODIES.containsKey(route);
            if (isSuccess || (mustBeRefused && !REFUSALS.contains(status))) {
                failures.add(route + " : le voisin reçoit " + status);
            }
        }
        JsonNode after = api.body(api.get(PORTFOLIOS + "/" + portfolioId, owner));

        assertThat(routes).hasSizeGreaterThanOrEqualTo(MIN_ROUTES);
        assertThat(failures).isEmpty();
        assertThat(after.get("name").asString()).isEqualTo("À moi");
        assertThat(after.get("cash").asString())
                .isEqualTo(before.get("cash").asString())
                .isNotEmpty();
        assertThat(after.get("totalValue").asString())
                .isEqualTo(before.get("totalValue").asString());
        // Sa liste ne montre jamais le portefeuille de l'autre
        assertThat(api.body(api.get(PORTFOLIOS, neighbour)).toString()).doesNotContain(portfolioId);
    }

    private Set<String> routesWithPortfolioId() {
        Set<String> routes = new TreeSet<>();
        for (RequestMappingInfo info : mappings.getHandlerMethods().keySet()) {
            if (info.getPathPatternsCondition() == null) {
                continue;
            }
            for (String pattern : info.getPathPatternsCondition().getPatternValues()) {
                if (!pattern.startsWith("/api/v1/") || !pattern.contains(VARIABLE)) {
                    continue;
                }
                Set<RequestMethod> methods =
                        info.getMethodsCondition().getMethods().isEmpty()
                                ? Set.of(RequestMethod.GET)
                                : info.getMethodsCondition().getMethods();
                methods.forEach(method -> routes.add(method.name() + " " + pattern));
            }
        }
        return routes;
    }
}

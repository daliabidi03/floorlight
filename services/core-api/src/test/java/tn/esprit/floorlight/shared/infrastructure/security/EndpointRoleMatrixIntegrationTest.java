package tn.esprit.floorlight.shared.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.MethodParameter;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ValueConstants;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.json.JsonMapper;

/**
 * Chaque route de core-api × chaque rôle, plus le visiteur (EXT-130, ADR-086) : le serveur vérifie
 * la permission lui-même, quel que soit l'écran. Les permissions de chaque rôle sont celles de la
 * base (V90), les comptes ceux de la démonstration.
 *
 * <ul>
 *   <li>Visiteur : toute route non publique répond 401, quelle que soit sa méthode.
 *   <li>Lecture (GET) : un rôle sans la permission reçoit 403 ; un rôle qui l'a n'est jamais
 *       refusé (401 ou 403).
 *   <li>Écriture : seul un rôle <em>sans</em> la permission l'appelle, avec un corps vide : la
 *       sécurité des méthodes refuse avant toute exécution, et rien ne réussit jamais (aucun 2xx).
 * </ul>
 *
 * La matrice obtenue est écrite dans {@code target/matrice-roles-endpoints-core-api.md}.
 */
@IntegrationTest
class EndpointRoleMatrixIntegrationTest {

    private static final Path REPORT = Path.of("target/matrice-roles-endpoints-core-api.md");
    private static final Map<String, String> ACCOUNTS = Map.of(
            "TRADER", "trader@floorlight.test",
            "INSTRUCTOR", "instructeur@floorlight.test",
            "ANALYST", "analyste@floorlight.test",
            "ADMIN", "admin@floorlight.test");
    private static final List<String> ROLES = List.of("TRADER", "INSTRUCTOR", "ANALYST", "ADMIN");
    private static final Pattern VARIABLE = Pattern.compile("\\{\\*?([^}:]+)(:[^}]*)?}");
    private static final Pattern QUOTED = Pattern.compile("'([^']+)'");
    /**
     * Les routes dont la permission dépend de la requête, vérifiée par le service : elles sont
     * ouvertes à tout compte, puis chaque écran demandé exige sa propre permission.
     */
    private static final Map<String, String> PERMISSION_BY_REQUEST = Map.of(
            "GET /api/v1/me/saved-views",
            "une vue enregistrée appartient à un écran d'administration : SavedViewScreen exige sa permission");

    private static final int MIN_ROUTES = 150;
    private static final int UNAUTHORIZED = 401;
    private static final int FORBIDDEN = 403;
    private static final int FIRST_SUCCESS = 200;
    private static final int FIRST_REDIRECT = 300;

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccountsService;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    private RequestMappingHandlerMapping mappings;

    /** Une route : sa méthode HTTP, son adresse d'exemple, et les permissions dont l'une suffit. */
    private record Route(HttpMethod method, String pattern, String path, Set<String> required, boolean isStream) {

        /** Aucune permission : tout compte connecté. */
        boolean isOpenToEveryAccount() {
            return required.isEmpty();
        }

        boolean isAllowedFor(Set<String> permissions) {
            return isOpenToEveryAccount() || required.stream().anyMatch(permissions::contains);
        }

        String label() {
            return method.name() + " " + pattern;
        }
    }

    @Test
    void everyRouteAnswersEachRoleAndTheVisitorAsItsPermissionSays() throws IOException {
        ApiClient api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        Map<String, String> tokens = new LinkedHashMap<>();
        Map<String, Set<String>> permissions = new LinkedHashMap<>();
        for (String role : ROLES) {
            tokens.put(
                    role,
                    api.login(ACCOUNTS.get(role), TestKeys.DEMO_ACCOUNTS_PASSWORD)
                            .accessToken());
            permissions.put(
                    role,
                    new TreeSet<>(jdbc.queryForList(
                            "SELECT permission_code FROM core.role_permissions WHERE role_code = ?",
                            String.class,
                            role)));
        }
        List<Route> routes = routes();
        List<String> failures = new ArrayList<>();
        Map<String, Map<String, String>> matrix = new LinkedHashMap<>();

        for (Route route : routes) {
            Map<String, String> row = new LinkedHashMap<>();
            int anonymous = status(route, null);
            if (anonymous != UNAUTHORIZED) {
                failures.add(route.label() + " : visiteur " + anonymous + " au lieu de 401");
            }
            row.put("VISITEUR", String.valueOf(anonymous));
            for (String role : ROLES) {
                boolean isAllowed = route.isAllowedFor(permissions.get(role));
                row.put(role, check(route, role, isAllowed, tokens.get(role), failures));
            }
            matrix.put(route.label(), row);
        }
        writeReport(routes, matrix);

        assertThat(routes).hasSizeGreaterThan(MIN_ROUTES);
        assertThat(failures).as("rapport : %s", REPORT.toAbsolutePath()).isEmpty();
    }

    /** Le code reçu par un rôle, ou ce qui a été vérifié sans appel. */
    private String check(Route route, String role, boolean isAllowed, String token, List<String> failures) {
        if (route.method() != HttpMethod.GET) {
            if (isAllowed) {
                // Une écriture permise n'est jamais appelée ici : elle s'exécuterait
                return "permis";
            }
            int status = status(route, token);
            if (status >= FIRST_SUCCESS && status < FIRST_REDIRECT) {
                failures.add(route.label() + " : " + role + " sans la permission a réussi (" + status + ")");
            } else if (status != FORBIDDEN) {
                // AUD-14 : la permission avant le corps, jamais 400 avec les noms des champs attendus
                failures.add(route.label() + " : " + role + " sans la permission reçoit " + status + " au lieu de 403");
            }
            return String.valueOf(status);
        }
        if (route.isStream()) {
            return isAllowed ? "permis (flux)" : "refusé (flux)";
        }
        int status = status(route, token);
        if (!isAllowed && status != FORBIDDEN) {
            failures.add(route.label() + " : " + role + " sans la permission reçoit " + status + " au lieu de 403");
        }
        if (isAllowed && status == FORBIDDEN && PERMISSION_BY_REQUEST.containsKey(route.label())) {
            return "403 (permission de l'écran demandé)";
        }
        if (isAllowed && (status == FORBIDDEN || status == UNAUTHORIZED)) {
            failures.add(route.label() + " : " + role + " avec la permission est refusé (" + status + ")");
        }
        return String.valueOf(status);
    }

    private int status(Route route, String token) {
        var request = mockMvc.method(route.method()).uri(route.path());
        if (token != null) {
            request = request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        if (route.method() != HttpMethod.GET) {
            request = request.contentType(MediaType.APPLICATION_JSON).content("{}");
        }
        return request.exchange().getResponse().getStatus();
    }

    /** Toutes les routes /api/v1/** non publiques, avec une adresse d'exemple bien typée. */
    private List<Route> routes() {
        var publicPaths = SecurityConfiguration.publicPathsMatcher();
        Set<Route> routes = new LinkedHashSet<>();
        for (Map.Entry<RequestMappingInfo, HandlerMethod> entry :
                mappings.getHandlerMethods().entrySet()) {
            RequestMappingInfo info = entry.getKey();
            HandlerMethod handler = entry.getValue();
            if (info.getPathPatternsCondition() == null) {
                continue;
            }
            Set<String> required = requiredPermissions(handler);
            boolean isStream =
                    SseEmitter.class.isAssignableFrom(handler.getMethod().getReturnType())
                            || info.getProducesCondition().getProducibleMediaTypes().stream()
                                    .anyMatch(MediaType.TEXT_EVENT_STREAM::includes);
            for (String pattern : info.getPathPatternsCondition().getPatternValues()) {
                if (!pattern.startsWith("/api/v1/")) {
                    continue;
                }
                String path = examplePath(pattern, handler) + exampleQuery(handler);
                var methods = info.getMethodsCondition().getMethods().isEmpty()
                        ? Set.of(org.springframework.web.bind.annotation.RequestMethod.GET)
                        : info.getMethodsCondition().getMethods();
                for (var method : methods) {
                    MockHttpServletRequest probe = new MockHttpServletRequest(method.name(), path.split("\\?")[0]);
                    probe.setServletPath(path.split("\\?")[0]);
                    if (publicPaths.matches(probe)) {
                        continue;
                    }
                    routes.add(new Route(HttpMethod.valueOf(method.name()), pattern, path, required, isStream));
                }
            }
        }
        return routes.stream()
                .sorted(Comparator.comparing(Route::pattern)
                        .thenComparing(route -> route.method().name()))
                .toList();
    }

    /** Les permissions de {@code @PreAuthorize}, sur la méthode ou sur la classe ; vide : tout compte. */
    private static Set<String> requiredPermissions(HandlerMethod handler) {
        Method method = handler.getMethod();
        PreAuthorize rule = AnnotatedElementUtils.findMergedAnnotation(method, PreAuthorize.class);
        if (rule == null) {
            rule = AnnotatedElementUtils.findMergedAnnotation(handler.getBeanType(), PreAuthorize.class);
        }
        if (rule == null || !rule.value().contains("Authority")) {
            return Set.of();
        }
        Set<String> permissions = new TreeSet<>();
        Matcher quoted = QUOTED.matcher(rule.value());
        while (quoted.find()) {
            permissions.add(quoted.group(1));
        }
        return permissions;
    }

    private static String examplePath(String pattern, HandlerMethod handler) {
        Matcher variable = VARIABLE.matcher(pattern);
        StringBuilder path = new StringBuilder();
        while (variable.find()) {
            String name = variable.group(1);
            Class<?> type = String.class;
            for (MethodParameter parameter : handler.getMethodParameters()) {
                PathVariable annotation = parameter.getParameterAnnotation(PathVariable.class);
                if (annotation != null && name.equals(nameOf(annotation.value(), annotation.name(), parameter))) {
                    type = parameter.getParameterType();
                }
            }
            variable.appendReplacement(path, Matcher.quoteReplacement(exampleValue(type)));
        }
        variable.appendTail(path);
        return path.toString();
    }

    private static String exampleQuery(HandlerMethod handler) {
        List<String> query = new ArrayList<>();
        for (MethodParameter parameter : handler.getMethodParameters()) {
            RequestParam annotation = parameter.getParameterAnnotation(RequestParam.class);
            if (annotation != null
                    && annotation.required()
                    && ValueConstants.DEFAULT_NONE.equals(annotation.defaultValue())
                    && !Map.class.isAssignableFrom(parameter.getParameterType())) {
                query.add(nameOf(annotation.value(), annotation.name(), parameter) + "="
                        + exampleValue(parameter.getParameterType()));
            }
        }
        return query.isEmpty() ? "" : "?" + String.join("&", query);
    }

    private static String nameOf(String value, String name, MethodParameter parameter) {
        if (!value.isEmpty()) {
            return value;
        }
        return name.isEmpty() ? parameter.getParameterName() : name;
    }

    /** Une valeur du bon type : la conversion ne refuse jamais avant la sécurité. */
    private static String exampleValue(Class<?> type) {
        if (type == UUID.class) {
            return UUID.randomUUID().toString();
        }
        if (type == Long.class || type == long.class || type == Integer.class || type == int.class) {
            return "1";
        }
        if (type == BigDecimal.class || type == Double.class || type == double.class) {
            return "1";
        }
        if (type == Boolean.class || type == boolean.class) {
            return "true";
        }
        if (type == LocalDate.class) {
            return "2026-01-02";
        }
        if (type == Instant.class) {
            return "2026-01-02T00:00:00Z";
        }
        if (type.isEnum() && type.getEnumConstants().length > 0) {
            return ((Enum<?>) type.getEnumConstants()[0]).name();
        }
        return "KO";
    }

    private static void writeReport(List<Route> routes, Map<String, Map<String, String>> matrix) throws IOException {
        StringBuilder text = new StringBuilder("# core-api : chaque route × chaque rôle (EXT-130)\n\n");
        text.append("Généré par `EndpointRoleMatrixIntegrationTest`. ")
                .append("« permis » : écriture permise, jamais appelée par le test.\n\n")
                .append("| Route | Permission (l'une suffit) | Visiteur | TRADER | INSTRUCTOR | ANALYST | ADMIN |\n")
                .append("|---|---|---|---|---|---|---|\n");
        for (Route route : routes) {
            Map<String, String> row = matrix.get(route.label());
            text.append("| `")
                    .append(route.label())
                    .append("` | ")
                    .append(route.isOpenToEveryAccount() ? "compte connecté" : String.join(", ", route.required()))
                    .append(" | ")
                    .append(row.get("VISITEUR"));
            for (String role : ROLES) {
                text.append(" | ").append(row.get(role));
            }
            text.append(" |\n");
        }
        Files.createDirectories(REPORT.getParent());
        Files.writeString(REPORT, text);
    }
}

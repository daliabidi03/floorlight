package tn.esprit.floorlight.shared.infrastructure.web;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.media.ArraySchema;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.IntegerSchema;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.ObjectSchema;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.StringSchema;
import java.util.ArrayList;
import java.util.List;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Contrat OpenAPI exact pour le client TypeScript généré (CLAUDE.md §5) :
 *
 * <ul>
 *   <li>chaque champ d'une réponse est toujours présent dans le JSON, il est donc déclaré
 *       obligatoire ; un champ qui peut valoir {@code null} le dit lui-même avec
 *       {@code @Schema(types = {"…", "null"})} ;
 *   <li>chaque réponse d'erreur (4xx, 5xx) a le format Problem Details de {@link ApiExceptionHandler}.
 * </ul>
 */
@Configuration
class OpenApiConfiguration {

    static final String PROBLEM_SCHEMA = "ProblemDetail";
    static final String PROBLEM_MEDIA_TYPE = "application/problem+json";
    /** Convention de nommage des corps de réponse (records {@code …Response} et {@code …Payload}). */
    private static final List<String> RESPONSE_SUFFIXES = List.of("Response", "Payload");

    @Bean
    OpenApiCustomizer exactResponseContract() {
        return openApi -> {
            Components components = openApi.getComponents();
            if (components == null) {
                return;
            }
            markResponseFieldsAsRequired(components);
            components.addSchemas(PROBLEM_SCHEMA, problemSchema());
            describeErrorsAsProblems(openApi);
        };
    }

    private static void markResponseFieldsAsRequired(Components components) {
        if (components.getSchemas() == null) {
            return;
        }
        // Swagger rend une table de schémas sans type : chacun est lu par son nom, comme Schema<?>
        for (String name : components.getSchemas().keySet()) {
            Schema<?> schema = components.getSchemas().get(name);
            boolean isResponse = RESPONSE_SUFFIXES.stream().anyMatch(name::endsWith);
            if (isResponse && schema.getProperties() != null) {
                schema.setRequired(new ArrayList<>(schema.getProperties().keySet()));
            }
        }
    }

    private static void describeErrorsAsProblems(OpenAPI openApi) {
        if (openApi.getPaths() == null) {
            return;
        }
        Content problemContent = new Content()
                .addMediaType(
                        PROBLEM_MEDIA_TYPE,
                        new MediaType().schema(new Schema<>().$ref("#/components/schemas/" + PROBLEM_SCHEMA)));
        openApi.getPaths().values().stream()
                .flatMap(path -> path.readOperations().stream())
                .filter(operation -> operation.getResponses() != null)
                .flatMap(operation -> operation.getResponses().entrySet().stream())
                .filter(response ->
                        response.getKey().startsWith("4") || response.getKey().startsWith("5"))
                // Seule exception : la santé renvoie son propre corps en 503 (dépendance en panne)
                .filter(response -> !isHealthBody(response.getValue().getContent()))
                .forEach(response -> response.getValue().setContent(problemContent));
    }

    private static boolean isHealthBody(Content content) {
        return content != null
                && content.values().stream()
                        .anyMatch(media -> media.getSchema() != null
                                && String.valueOf(media.getSchema().get$ref()).endsWith("HealthResponse"));
    }

    /** Format des erreurs de Floorlight (RFC 9457, ADR-005 §6). */
    private static Schema<?> problemSchema() {
        ObjectSchema fieldError = new ObjectSchema();
        fieldError.addProperty("field", new StringSchema());
        fieldError.addProperty("message", new StringSchema());
        fieldError.setRequired(List.of("field", "message"));
        ObjectSchema problem = new ObjectSchema();
        problem.description("Erreur au format Problem Details (RFC 9457), message en français");
        problem.addProperty("type", new StringSchema());
        problem.addProperty("title", new StringSchema());
        problem.addProperty("status", new IntegerSchema());
        problem.addProperty("detail", new StringSchema());
        problem.addProperty("instance", new StringSchema());
        problem.addProperty("code", new StringSchema().description("Code stable, ex. INVALID_CREDENTIALS"));
        problem.addProperty("correlationId", new StringSchema());
        problem.addProperty(
                "violations", new ArraySchema().items(new StringSchema()).description("Règles enfreintes"));
        problem.addProperty("errors", new ArraySchema().items(fieldError).description("Champs invalides"));
        problem.setRequired(List.of("title", "status", "detail", "code"));
        return problem;
    }
}

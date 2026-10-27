package tn.esprit.floorlight.shared.infrastructure.web;

import io.swagger.v3.oas.models.media.Schema;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Contrat OpenAPI exact pour le client TypeScript généré (CLAUDE.md §5) : chaque champ d'une réponse
 * est toujours présent dans le JSON, il est donc déclaré obligatoire. Un champ qui peut valoir
 * {@code null} le dit lui-même, avec {@code @Schema(types = {"…", "null"})}.
 */
@Configuration
class OpenApiConfiguration {

    /** Convention de nommage des corps de réponse (records {@code …Response} et {@code …Payload}). */
    private static final List<String> RESPONSE_SUFFIXES = List.of("Response", "Payload");

    @Bean
    OpenApiCustomizer responseFieldsAreAlwaysPresent() {
        return openApi -> {
            if (openApi.getComponents() == null || openApi.getComponents().getSchemas() == null) {
                return;
            }
            for (Map.Entry<String, Schema> entry :
                    openApi.getComponents().getSchemas().entrySet()) {
                Schema<?> schema = entry.getValue();
                if (isResponse(entry.getKey()) && schema.getProperties() != null) {
                    schema.setRequired(new ArrayList<>(schema.getProperties().keySet()));
                }
            }
        };
    }

    private static boolean isResponse(String schemaName) {
        return RESPONSE_SUFFIXES.stream().anyMatch(schemaName::endsWith);
    }
}

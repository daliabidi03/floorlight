package tn.esprit.floorlight.jobs.infrastructure;

import java.util.UUID;
import tn.esprit.floorlight.jobs.domain.JobEvent;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Lit un message de {@code jobs.events} (format de {@code libs/jobs}, {@code events.py}). */
class JobEventParser {

    private final JsonMapper jsonMapper;

    JobEventParser(JsonMapper jsonMapper) {
        this.jsonMapper = jsonMapper;
    }

    /** @throws IllegalArgumentException si le message est illisible ou incomplet */
    JobEvent parse(String message) {
        try {
            JsonNode node = jsonMapper.readTree(message);
            JsonNode resultId = node.path("resultId");
            return new JobEvent(
                    text(node, "service"),
                    UUID.fromString(text(node, "jobId")),
                    UUID.fromString(text(node, "ownerId")),
                    text(node, "kind"),
                    text(node, "status"),
                    node.path("progress").asInt(-1),
                    text(node, "message"),
                    resultId.isNull() || resultId.isMissingNode() ? null : UUID.fromString(resultId.asString()));
        } catch (JacksonException error) {
            throw new IllegalArgumentException("message de job illisible", error);
        }
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node.get(field);
        if (value == null || !value.isString()) {
            throw new IllegalArgumentException("champ manquant : " + field);
        }
        return value.asString();
    }
}

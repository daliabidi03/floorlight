package tn.esprit.floorlight.market.infrastructure;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import tn.esprit.floorlight.market.domain.MarketFeedStatus;
import tn.esprit.floorlight.market.domain.Quote;
import tn.esprit.floorlight.market.domain.QuoteSource;
import tn.esprit.floorlight.market.domain.ReplayProgress;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Lecture des messages JSON publiés par market-engine (montants en texte, horodatage ISO 8601 UTC).
 * Un message mal formé lève {@link IllegalArgumentException} : il est journalisé puis ignoré.
 */
final class QuoteMessageParser {

    private final JsonMapper jsonMapper;

    QuoteMessageParser(JsonMapper jsonMapper) {
        this.jsonMapper = jsonMapper;
    }

    Quote parseQuote(String message) {
        try {
            JsonNode node = jsonMapper.readTree(message);
            return new Quote(
                    text(node, "symbol"),
                    decimal(node, "price"),
                    decimal(node, "previousClose"),
                    decimal(node, "open"),
                    decimal(node, "high"),
                    decimal(node, "low"),
                    node.path("volume").asLong(),
                    node.path("sequence").asLong(),
                    Instant.parse(text(node, "generatedAt")),
                    QuoteSource.valueOf(text(node, "source")));
        } catch (RuntimeException error) {
            throw new IllegalArgumentException("cotation illisible", error);
        }
    }

    MarketFeedStatus parseStatus(String message) {
        try {
            JsonNode node = jsonMapper.readTree(message);
            return new MarketFeedStatus(
                    text(node, "mode"),
                    QuoteSource.valueOf(text(node, "source")),
                    node.path("isSessionScheduleEnforced").asBoolean(),
                    node.path("tickIntervalMs").asInt(),
                    Instant.parse(text(node, "heartbeatAt")),
                    replayOf(node.get("replay")));
        } catch (RuntimeException error) {
            throw new IllegalArgumentException("état du fil illisible", error);
        }
    }

    /** Horloge du rejeu ; absente ou nulle hors du mode Rejeu historique. */
    private static ReplayProgress replayOf(JsonNode replay) {
        if (replay == null || replay.isNull()) {
            return null;
        }
        return new ReplayProgress(
                Instant.parse(text(replay, "simulatedAt")),
                replay.path("speed").asInt(),
                LocalDate.parse(text(replay, "startDate")),
                replay.path("isFinished").asBoolean());
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node.get(field);
        if (value == null || !value.isString()) {
            throw new IllegalArgumentException("champ texte manquant : " + field);
        }
        return value.asString();
    }

    private static BigDecimal decimal(JsonNode node, String field) {
        return new BigDecimal(text(node, field));
    }
}

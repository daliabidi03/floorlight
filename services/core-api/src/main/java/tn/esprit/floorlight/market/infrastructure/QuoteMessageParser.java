package tn.esprit.floorlight.market.infrastructure;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import tn.esprit.floorlight.market.domain.MarketFeedStatus;
import tn.esprit.floorlight.market.domain.ProviderState;
import tn.esprit.floorlight.market.domain.Quote;
import tn.esprit.floorlight.market.domain.QuoteSource;
import tn.esprit.floorlight.market.domain.RealDelayedState;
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
            Instant generatedAt = Instant.parse(text(node, "generatedAt"));
            Instant quotedAt = instantOrNull(node, "quotedAt");
            return new Quote(
                    text(node, "symbol"),
                    decimal(node, "price"),
                    decimal(node, "previousClose"),
                    decimal(node, "open"),
                    decimal(node, "high"),
                    decimal(node, "low"),
                    node.path("volume").asLong(),
                    node.path("sequence").asLong(),
                    generatedAt,
                    // Message d'un market-engine antérieur à quotedAt : le prix date de sa publication
                    quotedAt == null ? generatedAt : quotedAt,
                    QuoteSource.valueOf(text(node, "source")),
                    // Le fournisseur ne répond plus : le prix est son dernier vrai cours (EXT-56)
                    instantOrNull(node, "feedInterruptedSince"));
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
                    replayOf(node.get("replay")),
                    realDelayedOf(node.get("realDelayed")));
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

    /** État des fournisseurs ; absent ou nul hors du mode Réel différé. */
    private static RealDelayedState realDelayedOf(JsonNode realDelayed) {
        if (realDelayed == null || realDelayed.isNull()) {
            return null;
        }
        JsonNode providers = realDelayed.get("providers");
        if (providers == null || !providers.isArray()) {
            throw new IllegalArgumentException("liste des fournisseurs manquante");
        }
        List<ProviderState> states = new ArrayList<>();
        for (JsonNode provider : providers) {
            states.add(new ProviderState(
                    text(provider, "provider"),
                    text(provider, "name"),
                    instantOrNull(provider, "lastSuccessAt"),
                    textOrNull(provider, "fallbackReason"),
                    instantOrNull(provider, "fallbackSince"),
                    instantOrNull(provider, "retryAt")));
        }
        return new RealDelayedState(states);
    }

    private static String textOrNull(JsonNode node, String field) {
        JsonNode value = node.get(field);
        return value == null || value.isNull() ? null : text(node, field);
    }

    private static Instant instantOrNull(JsonNode node, String field) {
        String value = textOrNull(node, field);
        return value == null ? null : Instant.parse(value);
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

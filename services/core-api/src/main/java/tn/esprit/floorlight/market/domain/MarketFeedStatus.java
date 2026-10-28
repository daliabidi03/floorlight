package tn.esprit.floorlight.market.domain;

import java.time.Instant;

/**
 * État du fil des prix publié par market-engine : mode des données, horaires, cadence, et horloge
 * du rejeu ({@code replay}, {@code null} hors du mode Rejeu historique).
 */
public record MarketFeedStatus(
        String mode,
        QuoteSource source,
        boolean isSessionScheduleEnforced,
        int tickIntervalMs,
        Instant heartbeatAt,
        ReplayProgress replay) {}

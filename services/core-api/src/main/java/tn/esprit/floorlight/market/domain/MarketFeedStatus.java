package tn.esprit.floorlight.market.domain;

import java.time.Instant;

/**
 * État du fil des prix publié par market-engine : mode des données, horaires, cadence, horloge du
 * rejeu ({@code replay}, {@code null} hors du mode Rejeu historique) et état du fournisseur
 * ({@code realDelayed}, {@code null} hors du mode Réel différé).
 */
public record MarketFeedStatus(
        String mode,
        QuoteSource source,
        boolean isSessionScheduleEnforced,
        int tickIntervalMs,
        Instant heartbeatAt,
        ReplayProgress replay,
        RealDelayedState realDelayed) {}

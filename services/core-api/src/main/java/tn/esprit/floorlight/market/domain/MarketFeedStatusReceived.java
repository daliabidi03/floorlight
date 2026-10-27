package tn.esprit.floorlight.market.domain;

/** L'état du fil des prix vient d'arriver de market-engine (événement interne, synchrone). */
public record MarketFeedStatusReceived(MarketFeedStatus status) {}

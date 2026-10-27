package tn.esprit.floorlight.market.domain;

/** Une cotation vient d'arriver de market-engine (événement interne, synchrone). */
public record QuoteReceived(Quote quote) {}

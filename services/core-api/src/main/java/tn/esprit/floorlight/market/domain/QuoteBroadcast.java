package tn.esprit.floorlight.market.domain;

/** Diffusion des cotations aux navigateurs connectés (port ; implémenté en WebSocket STOMP). */
public interface QuoteBroadcast {

    void sendQuote(Quote quote);

    void sendStatus(MarketFeedStatus status);
}

package tn.esprit.floorlight.market.infrastructure;

/** Canaux et clés Redis publiés par market-engine (ADR-002 D5, `app/services/quote_channels.py`). */
final class RedisMarketChannels {

    static final String TICKS_PATTERN = "market.ticks.*";
    static final String STATUS_CHANNEL = "market.status";
    static final String LATEST_QUOTES_PATTERN = "quote:latest:*";

    private RedisMarketChannels() {}
}

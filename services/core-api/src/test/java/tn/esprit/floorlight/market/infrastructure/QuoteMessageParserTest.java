package tn.esprit.floorlight.market.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.market.domain.MarketFeedStatus;
import tn.esprit.floorlight.market.domain.ProviderState;
import tn.esprit.floorlight.market.domain.Quote;
import tn.esprit.floorlight.market.domain.QuoteSource;
import tn.esprit.floorlight.market.domain.ReplayProgress;
import tools.jackson.databind.json.JsonMapper;

/** Messages de market-engine, tels qu'écrits par `Quote.to_message()` (Python). */
class QuoteMessageParserTest {

    static final String KO_MESSAGE = """
            {"schemaVersion": 1, "symbol": "KO", "price": "91.21", "previousClose": "91.18",
             "open": "91.20", "high": "91.25", "low": "91.15", "volume": 1500, "sequence": 42,
             "generatedAt": "2026-10-27T14:00:01.250000Z", "source": "SIMULATED"}
            """;

    private final QuoteMessageParser parser =
            new QuoteMessageParser(JsonMapper.builder().build());

    @Test
    void aQuoteKeepsItsExactDecimalAmounts() {
        Quote quote = parser.parseQuote(KO_MESSAGE);

        assertThat(quote.symbol()).isEqualTo("KO");
        assertThat(quote.price()).isEqualByComparingTo("91.21");
        assertThat(quote.price().scale()).isEqualTo(2);
        assertThat(quote.high()).isEqualByComparingTo("91.25");
        assertThat(quote.volume()).isEqualTo(1500);
        assertThat(quote.sequence()).isEqualTo(42);
        assertThat(quote.generatedAt()).isEqualTo(Instant.parse("2026-10-27T14:00:01.25Z"));
        assertThat(quote.source()).isEqualTo(QuoteSource.SIMULATED);
    }

    @Test
    void aDelayedQuoteKeepsTheTimeOfItsMarket() {
        Quote quote = parser.parseQuote("""
                {"schemaVersion": 1, "symbol": "KO", "price": "91.18", "previousClose": "92.70",
                 "open": "92.10", "high": "92.95", "low": "90.81", "volume": 1000000, "sequence": 3,
                 "generatedAt": "2026-10-27T14:00:01Z", "quotedAt": "2026-10-27T13:45:00Z",
                 "source": "REAL_DELAYED"}
                """);

        assertThat(quote.generatedAt()).isEqualTo(Instant.parse("2026-10-27T14:00:01Z"));
        assertThat(quote.quotedAt()).isEqualTo(Instant.parse("2026-10-27T13:45:00Z"));
    }

    @Test
    void anInterruptedFeedKeepsTheLastRealPriceAndSaysSinceWhen() {
        Quote quote = parser.parseQuote("""
                {"schemaVersion": 1, "symbol": "KO", "price": "93.79", "previousClose": "94.99",
                 "open": "95.00", "high": "95.16", "low": "93.22", "volume": 24780924, "sequence": 7,
                 "generatedAt": "2026-11-10T15:00:00Z", "quotedAt": "2026-11-07T20:59:58Z",
                 "source": "REAL_DELAYED", "feedInterruptedSince": "2026-11-10T14:55:00Z"}
                """);

        assertThat(quote.source()).isEqualTo(QuoteSource.REAL_DELAYED);
        assertThat(quote.quotedAt()).isEqualTo(Instant.parse("2026-11-07T20:59:58Z"));
        assertThat(quote.feedInterruptedSince()).isEqualTo(Instant.parse("2026-11-10T14:55:00Z"));
        assertThat(parser.parseQuote(KO_MESSAGE).feedInterruptedSince()).isNull();
    }

    @Test
    void aBondPricedOnItsOfficialCurveSaysItIsComputed() {
        // Étape 3 : prix du Bund calculé sur la courbe de la Bundesbank du 28/10, daté de ce jour
        Quote quote = parser.parseQuote("""
                {"schemaVersion": 1, "symbol": "BUND-2035", "price": "94.36", "previousClose": "94.21",
                 "open": "94.36", "high": "94.36", "low": "94.36", "volume": 0, "sequence": 1,
                 "generatedAt": "2026-10-29T09:00:00Z", "quotedAt": "2026-10-28T00:00:00Z",
                 "source": "COMPUTED_FROM_CURVE"}
                """);

        assertThat(quote.source()).isEqualTo(QuoteSource.COMPUTED_FROM_CURVE);
        assertThat(quote.quotedAt()).isEqualTo(Instant.parse("2026-10-28T00:00:00Z"));
    }

    @Test
    void aQuoteWithoutMarketTimeIsDatedAtItsPublication() {
        Quote quote = parser.parseQuote(KO_MESSAGE);

        assertThat(quote.quotedAt()).isEqualTo(quote.generatedAt());
    }

    @Test
    void theFeedStatusIsRead() {
        MarketFeedStatus status = parser.parseStatus("""
                {"schemaVersion": 1, "mode": "SIMULATED", "source": "SIMULATED",
                 "isSessionScheduleEnforced": false, "tickIntervalMs": 1000, "settingsVersion": 1,
                 "heartbeatAt": "2026-10-27T14:00:00Z"}
                """);

        assertThat(status)
                .isEqualTo(new MarketFeedStatus(
                        "SIMULATED",
                        QuoteSource.SIMULATED,
                        false,
                        1000,
                        Instant.parse("2026-10-27T14:00:00Z"),
                        null,
                        null));
    }

    @Test
    void theReplayClockIsReadInReplayMode() {
        MarketFeedStatus status = parser.parseStatus("""
                {"schemaVersion": 1, "mode": "HISTORICAL_REPLAY", "source": "HISTORICAL_REPLAY",
                 "isSessionScheduleEnforced": true, "tickIntervalMs": 1000, "settingsVersion": 3,
                 "heartbeatAt": "2026-10-28T10:00:00Z",
                 "replay": {"simulatedAt": "2020-03-02T14:35:00Z", "speed": 1000,
                            "startDate": "2020-03-02", "isFinished": false}}
                """);

        assertThat(status.replay())
                .isEqualTo(new ReplayProgress(
                        Instant.parse("2020-03-02T14:35:00Z"), 1000, LocalDate.parse("2020-03-02"), false));
        assertThat(status.source()).isEqualTo(QuoteSource.HISTORICAL_REPLAY);
    }

    @Test
    void eachProviderStateIsReadInRealDelayedModeIncludingAFallback() {
        MarketFeedStatus status = parser.parseStatus("""
                {"schemaVersion": 1, "mode": "REAL_DELAYED", "source": "REAL_DELAYED",
                 "isSessionScheduleEnforced": true, "tickIntervalMs": 1000, "settingsVersion": 4,
                 "heartbeatAt": "2026-10-28T14:00:13Z", "replay": null,
                 "realDelayed": {"providers": [
                   {"provider": "BCT", "name": "Banque centrale de Tunisie",
                    "lastSuccessAt": "2026-10-28T13:55:00Z", "fallbackReason": null,
                    "fallbackSince": null, "retryAt": null},
                   {"provider": "YAHOO_FINANCE", "name": "Yahoo Finance",
                    "lastSuccessAt": "2026-10-28T14:00:00Z", "fallbackReason": "UNAVAILABLE",
                    "fallbackSince": "2026-10-28T14:00:12Z", "retryAt": "2026-10-28T14:05:12Z"}]}}
                """);

        assertThat(status.mode()).isEqualTo("REAL_DELAYED");
        // La BCT répond encore : la plateforme reste en Réel différé, Yahoo est en repli
        assertThat(status.source()).isEqualTo(QuoteSource.REAL_DELAYED);
        assertThat(status.realDelayed().providers())
                .containsExactly(
                        new ProviderState(
                                "BCT",
                                "Banque centrale de Tunisie",
                                Instant.parse("2026-10-28T13:55:00Z"),
                                null,
                                null,
                                null),
                        new ProviderState(
                                "YAHOO_FINANCE",
                                "Yahoo Finance",
                                Instant.parse("2026-10-28T14:00:00Z"),
                                "UNAVAILABLE",
                                Instant.parse("2026-10-28T14:00:12Z"),
                                Instant.parse("2026-10-28T14:05:12Z")));
    }

    @Test
    void aRealDelayedStateWithoutItsProvidersIsRejected() {
        assertThatThrownBy(() -> parser.parseStatus("""
                        {"mode": "REAL_DELAYED", "source": "REAL_DELAYED", "heartbeatAt": "2026-10-28T14:00:13Z",
                         "realDelayed": {"provider": "Yahoo Finance"}}
                        """)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void aMalformedMessageIsRejectedWithoutCrashing() {
        assertThatThrownBy(() -> parser.parseQuote("{\"symbol\": \"KO\"}"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> parser.parseQuote("pas du JSON")).isInstanceOf(IllegalArgumentException.class);
    }
}

package tn.esprit.floorlight.market.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.market.domain.MarketFeedStatus;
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
    void theFeedStatusIsRead() {
        MarketFeedStatus status = parser.parseStatus("""
                {"schemaVersion": 1, "mode": "SIMULATED", "source": "SIMULATED",
                 "isSessionScheduleEnforced": false, "tickIntervalMs": 1000, "settingsVersion": 1,
                 "heartbeatAt": "2026-10-27T14:00:00Z"}
                """);

        assertThat(status)
                .isEqualTo(new MarketFeedStatus(
                        "SIMULATED", QuoteSource.SIMULATED, false, 1000, Instant.parse("2026-10-27T14:00:00Z"), null));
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
    void aMalformedMessageIsRejectedWithoutCrashing() {
        assertThatThrownBy(() -> parser.parseQuote("{\"symbol\": \"KO\"}"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> parser.parseQuote("pas du JSON")).isInstanceOf(IllegalArgumentException.class);
    }
}

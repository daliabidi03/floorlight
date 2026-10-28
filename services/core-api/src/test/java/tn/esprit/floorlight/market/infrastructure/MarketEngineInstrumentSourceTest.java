package tn.esprit.floorlight.market.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.market.domain.InstrumentSource.InstrumentSourceUnavailable;

/** Lecture du catalogue auprès d'un faux market-engine local (ADR-012 D6). */
class MarketEngineInstrumentSourceTest {

    private static final String TOKEN = "jeton-de-service-de-test";
    private static final String ONE_INSTRUMENT = """
            [{"symbol": "AAPL", "name": "Apple Inc.", "assetClass": "EQUITY", "marketCode": "NASDAQ",
              "currency": "USD", "tickSize": "0.01", "lotSize": "1", "isTradable": true,
              "provider": "YAHOO_FINANCE"}]
            """;

    private final AtomicReference<String> receivedAuthorization = new AtomicReference<>();
    private HttpServer server;

    private MarketEngineInstrumentSource sourceAnswering(int status, String body) throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext(MarketEngineInstrumentSource.INSTRUMENTS_PATH, exchange -> {
            receivedAuthorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            try (OutputStream output = exchange.getResponseBody()) {
                output.write(bytes);
            }
        });
        server.start();
        return sourceAt("http://127.0.0.1:" + server.getAddress().getPort());
    }

    private static MarketEngineInstrumentSource sourceAt(String url) {
        MarketEngineProperties properties =
                new MarketEngineProperties(url, Duration.ofSeconds(1), Duration.ofSeconds(1));
        return new MarketEngineInstrumentSource(
                new MarketEngineClientConfiguration().marketEngineRestClient(properties, TOKEN));
    }

    @AfterEach
    void stopServer() {
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    void theCatalogueIsReadWithTheServiceToken() throws IOException {
        List<InstrumentTerms> instruments = sourceAnswering(200, ONE_INSTRUMENT).fetchAll();

        assertThat(receivedAuthorization.get()).isEqualTo("Bearer " + TOKEN);
        assertThat(instruments)
                .containsExactly(new InstrumentTerms(
                        "AAPL", "Apple Inc.", "EQUITY", "NASDAQ", "USD", new BigDecimal("0.01"), BigDecimal.ONE, true));
    }

    @Test
    void aServerErrorMakesTheSourceUnavailable() throws IOException {
        MarketEngineInstrumentSource source = sourceAnswering(503, "{\"code\": \"SERVICE_TOKEN_NOT_CONFIGURED\"}");

        assertThatThrownBy(source::fetchAll).isInstanceOf(InstrumentSourceUnavailable.class);
    }

    @Test
    void anUnexpectedFormatMakesTheSourceUnavailable() throws IOException {
        MarketEngineInstrumentSource source = sourceAnswering(200, "<html>pas du JSON</html>");

        assertThatThrownBy(source::fetchAll).isInstanceOf(InstrumentSourceUnavailable.class);
    }

    @Test
    void anAbsentEngineMakesTheSourceUnavailable() {
        MarketEngineInstrumentSource source = sourceAt("http://127.0.0.1:1");

        assertThatThrownBy(source::fetchAll).isInstanceOf(InstrumentSourceUnavailable.class);
    }
}

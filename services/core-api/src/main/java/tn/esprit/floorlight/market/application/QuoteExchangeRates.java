package tn.esprit.floorlight.market.application;

import java.time.Clock;
import java.util.Optional;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.market.ExchangeRate;
import tn.esprit.floorlight.market.ExchangeRates;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.LatestPrices;
import tn.esprit.floorlight.market.domain.CurrencyCrossing;

/** Taux de change et derniers prix, lus dans le cache des cotations (ADR-012 D2, D6). */
@Component
class QuoteExchangeRates implements ExchangeRates, LatestPrices {

    private final QuoteCache quotes;
    private final Clock clock;

    QuoteExchangeRates(QuoteCache quotes, Clock clock) {
        this.quotes = quotes;
        this.clock = clock;
    }

    @Override
    public Optional<ExchangeRate> rate(String from, String to) {
        return CurrencyCrossing.rate(from, to, clock.instant(), quotes::find)
                .map(crossed -> new ExchangeRate(
                        from,
                        to,
                        crossed.rate(),
                        crossed.pairs(),
                        crossed.source().name(),
                        crossed.quotedAt()));
    }

    @Override
    public Optional<LatestPrice> latest(String symbol) {
        return quotes.find(symbol)
                .map(quote -> new LatestPrice(
                        quote.symbol(),
                        quote.price(),
                        quote.previousClose(),
                        quote.source().name(),
                        quote.quotedAt()));
    }
}

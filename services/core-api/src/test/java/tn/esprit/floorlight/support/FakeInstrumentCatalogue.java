package tn.esprit.floorlight.support;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;

/** Catalogue des tests : market-engine ne tourne pas, ces instruments le remplacent. */
public class FakeInstrumentCatalogue implements InstrumentCatalogue {

    public static final InstrumentTerms APPLE = equity("AAPL", "Apple Inc.", "NASDAQ", "USD", "0.01");
    public static final InstrumentTerms AIRBUS = equity("AIR", "Airbus", "EURONEXT_PARIS", "EUR", "0.01");
    /** Réservé aux tests des protections : leurs déclenchements tournent en arrière-plan. */
    public static final InstrumentTerms MICROSOFT = equity("MSFT", "Microsoft", "NASDAQ", "USD", "0.01");

    public static final InstrumentTerms TOYOTA = equity("7203", "Toyota Motor", "TSE", "JPY", "1");
    public static final InstrumentTerms EURO_DOLLAR = new InstrumentTerms(
            "EURUSD", "Euro / Dollar", "FOREX", "FOREX", "USD", new BigDecimal("0.00001"), BigDecimal.ONE, true);
    public static final InstrumentTerms SP_500 = new InstrumentTerms(
            "SPX", "S&P 500", "INDEX", "NYSE", "USD", new BigDecimal("0.01"), BigDecimal.ONE, false);

    private final Map<String, InstrumentTerms> instruments =
            List.of(APPLE, AIRBUS, MICROSOFT, TOYOTA, EURO_DOLLAR, SP_500).stream()
                    .collect(Collectors.toMap(InstrumentTerms::symbol, Function.identity()));

    private static InstrumentTerms equity(String symbol, String name, String market, String currency, String tick) {
        return new InstrumentTerms(
                symbol, name, "EQUITY", market, currency, new BigDecimal(tick), BigDecimal.ONE, true);
    }

    @Override
    public Optional<InstrumentTerms> find(String symbol) {
        return Optional.ofNullable(instruments.get(symbol));
    }

    @Override
    public List<InstrumentTerms> all() {
        return List.copyOf(instruments.values());
    }
}

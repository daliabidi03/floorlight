package tn.esprit.floorlight.market.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;

/**
 * Taux de change entre deux devises, à partir des paires du catalogue (ADR-012 D2). Une paire a
 * pour symbole ses deux devises accolées : {@code EURUSD} vaut le prix d'1 EUR en USD.
 *
 * <p>Dans l'ordre : même devise (1) ; paire directe ({@code EURUSD} pour EUR → USD) ; paire
 * inverse (1 / {@code EURUSD} pour USD → EUR) ; sinon, en passant par le dollar (EUR → TND =
 * EUR → USD × USD → TND).
 */
public final class CurrencyCrossing {

    /** Devise pivot : toutes les devises du catalogue ont une paire face au dollar. */
    public static final String PIVOT = "USD";
    /** Décimales d'un taux : 10, arrondi au plus proche pair. */
    public static final int RATE_SCALE = 10;
    /**
     * Du moins fiable au plus fiable : un prix simulé, un prix du passé rejoué, un prix calculé sur des
     * données officielles, un prix réel.
     */
    private static final Map<QuoteSource, Integer> RELIABILITY = Map.of(
            QuoteSource.SIMULATED,
            0,
            QuoteSource.HISTORICAL_REPLAY,
            1,
            QuoteSource.COMPUTED_FROM_CURVE,
            2,
            QuoteSource.REAL_DELAYED,
            3);

    private CurrencyCrossing() {}

    public static Optional<CrossedRate> rate(
            String from, String to, Instant now, Function<String, Optional<Quote>> quotes) {
        if (from.equals(to)) {
            return Optional.of(new CrossedRate(BigDecimal.ONE, List.of(), QuoteSource.REAL_DELAYED, now));
        }
        Optional<CrossedRate> direct = single(from, to, quotes);
        if (direct.isPresent() || from.equals(PIVOT) || to.equals(PIVOT)) {
            return direct;
        }
        return single(from, PIVOT, quotes)
                .flatMap(first -> single(PIVOT, to, quotes)
                        .map(second -> new CrossedRate(
                                first.rate().multiply(second.rate()).setScale(RATE_SCALE, RoundingMode.HALF_EVEN),
                                List.of(first.pairs().getFirst(), second.pairs().getFirst()),
                                lessReliable(first.source(), second.source()),
                                older(first.quotedAt(), second.quotedAt()))));
    }

    private static Optional<CrossedRate> single(String from, String to, Function<String, Optional<Quote>> quotes) {
        Optional<Quote> direct = quotes.apply(from + to);
        if (direct.isPresent()) {
            Quote quote = direct.get();
            return Optional.of(new CrossedRate(
                    quote.price().setScale(RATE_SCALE, RoundingMode.HALF_EVEN),
                    List.of(quote.symbol()),
                    quote.source(),
                    quote.quotedAt()));
        }
        return quotes.apply(to + from)
                .filter(quote -> quote.price().signum() > 0)
                .map(quote -> new CrossedRate(
                        BigDecimal.ONE.divide(quote.price(), RATE_SCALE, RoundingMode.HALF_EVEN),
                        List.of(quote.symbol()),
                        quote.source(),
                        quote.quotedAt()));
    }

    /** Un taux simulé reste simulé, même croisé avec un taux réel : l'écran doit le dire. */
    static QuoteSource lessReliable(QuoteSource first, QuoteSource second) {
        return RELIABILITY.get(first) <= RELIABILITY.get(second) ? first : second;
    }

    private static Instant older(Instant first, Instant second) {
        return first.isBefore(second) ? first : second;
    }
}

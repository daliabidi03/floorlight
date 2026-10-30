package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.market.ExchangeRate;
import tn.esprit.floorlight.market.ExchangeRates;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.LatestPrices;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.portfolio.domain.Portfolio;
import tn.esprit.floorlight.portfolio.domain.Position;
import tn.esprit.floorlight.portfolio.domain.Positions;
import tn.esprit.floorlight.portfolio.domain.ReferenceCurrency;

/**
 * Valeur d'un portefeuille (UI-03, docs/formules.md F-TRD-02) : chaque position ouverte au dernier
 * cours, convertie au taux du moment. Sans cours ou sans taux, la position compte pour sa base de
 * coût et la valeur est dite « estimée ».
 */
@Component
class PortfolioValuation {

    /** Clé des liquidités dans la répartition par classe d'actifs. */
    static final String CASH = "CASH";
    /** Décimales d'une part (0,2534 = 25,34 %). */
    static final int SHARE_SCALE = 4;

    private final Positions positions;
    private final LatestPrices latestPrices;
    private final ExchangeRates exchangeRates;

    PortfolioValuation(Positions positions, LatestPrices latestPrices, ExchangeRates exchangeRates) {
        this.positions = positions;
        this.latestPrices = latestPrices;
        this.exchangeRates = exchangeRates;
    }

    PortfolioSummary summarize(Portfolio portfolio) {
        return summarize(portfolio, positions.findOpenByPortfolio(portfolio.id()));
    }

    /** Même calcul, sur les positions ouvertes déjà lues : tous les portefeuilles en une lecture (ADM-09). */
    PortfolioSummary summarize(Portfolio portfolio, List<Position> openPositions) {
        List<PositionView> open = openPositions.stream()
                .map(position -> value(position, portfolio.referenceCurrency()))
                .toList();
        ReferenceCurrency currency = portfolio.referenceCurrency();
        BigDecimal invested = open.stream()
                .map(view -> view.marketValue().orElse(view.position().costBasis()))
                .reduce(currency.round(BigDecimal.ZERO), BigDecimal::add);
        boolean isComplete = open.stream().allMatch(view -> view.marketValue().isPresent());
        return PortfolioSummary.of(portfolio, invested, isComplete, open.size());
    }

    /** Positions ouvertes au dernier cours et au taux du moment (UI-04, F-TRD-02). */
    List<PositionView> valueOpenPositions(Portfolio portfolio) {
        return positions.findOpenByPortfolio(portfolio.id()).stream()
                .map(position -> value(position, portfolio.referenceCurrency()))
                .toList();
    }

    /**
     * Répartition par classe d'actifs et par devise (UI-03, F-TRD-10) : chaque position à sa valeur
     * du moment, les liquidités en plus ; parts de la valeur totale, à 4 décimales.
     */
    Allocation allocate(Portfolio portfolio) {
        List<PositionView> open = valueOpenPositions(portfolio);
        BigDecimal cash = portfolio.cash();
        Map<String, BigDecimal> byAssetClass = new HashMap<>();
        Map<String, BigDecimal> byCurrency = new HashMap<>();
        if (cash.signum() > 0) {
            byAssetClass.put(CASH, cash);
            byCurrency.put(portfolio.referenceCurrency().name(), cash);
        }
        for (PositionView view : open) {
            BigDecimal value = view.marketValue().orElse(view.position().costBasis());
            byAssetClass.merge(view.position().assetClass(), value, BigDecimal::add);
            byCurrency.merge(exposureCurrency(view.position()), value, BigDecimal::add);
        }
        BigDecimal total = byAssetClass.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        return new Allocation(
                total,
                slices(byAssetClass, total),
                slices(byCurrency, total),
                open.stream().allMatch(view -> view.marketValue().isPresent()));
    }

    /**
     * Devise à laquelle la position expose le portefeuille : celle des prix, sauf pour une paire de
     * devises, où l'on détient la devise de base (acheter EUR/USD, c'est détenir des euros).
     */
    static String exposureCurrency(Position position) {
        return HoldingsSnapshot.exposureCurrencyOf(position.symbol(), position.assetClass(), position.currency());
    }

    private static List<AllocationSlice> slices(Map<String, BigDecimal> values, BigDecimal total) {
        return values.entrySet().stream()
                .map(entry -> new AllocationSlice(
                        entry.getKey(),
                        entry.getValue(),
                        total.signum() == 0
                                ? BigDecimal.ZERO
                                : entry.getValue().divide(total, SHARE_SCALE, RoundingMode.HALF_EVEN)))
                .sorted(Comparator.comparing(AllocationSlice::value).reversed().thenComparing(AllocationSlice::key))
                .toList();
    }

    private PositionView value(Position position, ReferenceCurrency currency) {
        Optional<LatestPrice> price = latestPrices.latest(position.symbol());
        Optional<ExchangeRate> rate = exchangeRates.rate(position.currency(), currency.name());
        Optional<BigDecimal> marketValue = price.flatMap(found -> rate.map(conversion ->
                currency.round(position.quantity().multiply(found.price()).multiply(conversion.rate()))));
        return new PositionView(
                position, price, marketValue, marketValue.map(amount -> amount.subtract(position.costBasis())));
    }
}

package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.market.ExchangeRate;
import tn.esprit.floorlight.market.ExchangeRates;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.LatestPrices;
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

    private final Positions positions;
    private final LatestPrices latestPrices;
    private final ExchangeRates exchangeRates;

    PortfolioValuation(Positions positions, LatestPrices latestPrices, ExchangeRates exchangeRates) {
        this.positions = positions;
        this.latestPrices = latestPrices;
        this.exchangeRates = exchangeRates;
    }

    PortfolioSummary summarize(Portfolio portfolio) {
        ReferenceCurrency currency = portfolio.referenceCurrency();
        List<Position> open = positions.findOpenByPortfolio(portfolio.id());
        BigDecimal invested = currency.round(BigDecimal.ZERO);
        boolean isComplete = true;
        for (Position position : open) {
            Optional<BigDecimal> value = marketValue(position, currency);
            isComplete &= value.isPresent();
            invested = invested.add(value.orElse(position.costBasis()));
        }
        return PortfolioSummary.of(portfolio, invested, isComplete, open.size());
    }

    /** Quantité × dernier cours × taux, aux décimales de la devise du portefeuille. */
    Optional<BigDecimal> marketValue(Position position, ReferenceCurrency currency) {
        Optional<LatestPrice> price = latestPrices.latest(position.symbol());
        Optional<ExchangeRate> rate = exchangeRates.rate(position.currency(), currency.name());
        if (price.isEmpty() || rate.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(currency.round(position.quantity()
                .multiply(price.get().price())
                .multiply(rate.get().rate())));
    }
}

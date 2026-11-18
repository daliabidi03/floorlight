package tn.esprit.floorlight.risk.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.market.ExchangeRate;
import tn.esprit.floorlight.market.ExchangeRates;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.LatestPrices;
import tn.esprit.floorlight.risk.ModelRisk;
import tn.esprit.floorlight.risk.domain.RiskCalculator;
import tn.esprit.floorlight.risk.domain.RiskQuery;
import tn.esprit.floorlight.risk.domain.RiskQuery.RiskHolding;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.risk.domain.RiskReport.Diversification;
import tn.esprit.floorlight.risk.domain.RiskReport.PortfolioIndicators;

/**
 * Mesure un portefeuille modèle (EXT-145) : chaque part devient une position de valeur part × nominal,
 * convertie en titres au dernier cours ; market-engine en donne le même rapport qu'à un portefeuille.
 */
@Service
class ModelRiskService implements ModelRisk {

    private static final int QUANTITY_SCALE = 6;

    private final RiskCalculator calculator;
    private final InstrumentCatalogue catalogue;
    private final LatestPrices latestPrices;
    private final ExchangeRates exchangeRates;

    ModelRiskService(
            RiskCalculator calculator,
            InstrumentCatalogue catalogue,
            LatestPrices latestPrices,
            ExchangeRates exchangeRates) {
        this.calculator = calculator;
        this.catalogue = catalogue;
        this.latestPrices = latestPrices;
        this.exchangeRates = exchangeRates;
    }

    @Override
    public ModelRiskSummary measure(String referenceCurrency, List<ModelWeight> weights) {
        List<RiskHolding> holdings = weights.stream()
                .map(weight -> holding(referenceCurrency, weight))
                .toList();
        RiskReport report = calculator.report(new RiskQuery(referenceCurrency, BigDecimal.ZERO, holdings));
        Optional<PortfolioIndicators> indicators = report.portfolio();
        return new ModelRiskSummary(
                report.status().name(),
                report.observations(),
                indicators.flatMap(PortfolioIndicators::annualizedVolatility),
                RiskInputs.historicalLoss(report).map(RiskReport.Loss::valueAtRiskRatio),
                indicators.map(PortfolioIndicators::maxDrawdown),
                indicators.flatMap(PortfolioIndicators::sharpeRatio),
                report.exposure().effectivePositions(),
                report.diversification().map(Diversification::score),
                report.diversificationRatio(),
                report.allocations().stream()
                        .map(group -> new AllocationGroup(
                                group.dimension().name(),
                                group.lines().stream()
                                        .map(line -> new AllocationLine(line.key(), line.label(), line.weight()))
                                        .toList()))
                        .toList(),
                report.hasSyntheticHistory());
    }

    /** La valeur part × nominal, et le nombre de titres qu'elle achète au dernier cours (1 sans cours). */
    private RiskHolding holding(String referenceCurrency, ModelWeight weight) {
        BigDecimal value = NOMINAL.multiply(weight.weight());
        Optional<BigDecimal> unitPrice = catalogue
                .find(weight.symbol())
                .map(InstrumentTerms::currency)
                .flatMap(currency -> latestPrices
                        .latest(weight.symbol())
                        .map(LatestPrice::price)
                        .flatMap(price -> exchangeRates
                                .rate(currency, referenceCurrency)
                                .map(ExchangeRate::rate)
                                .map(price::multiply)));
        BigDecimal quantity = unitPrice
                .filter(price -> price.signum() > 0)
                .map(price -> value.divide(price, QUANTITY_SCALE, RoundingMode.HALF_EVEN))
                .orElse(BigDecimal.ONE);
        return new RiskHolding(weight.symbol(), quantity, value);
    }
}

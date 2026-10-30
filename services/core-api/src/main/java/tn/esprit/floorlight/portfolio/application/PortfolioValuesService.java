package tn.esprit.floorlight.portfolio.application;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.portfolio.PortfolioValues;
import tn.esprit.floorlight.portfolio.domain.Portfolios;
import tn.esprit.floorlight.portfolio.domain.Position;
import tn.esprit.floorlight.portfolio.domain.Positions;

/** Tous les portefeuilles valorisés en deux lectures, quel que soit leur nombre (ADM-09). */
@Service
class PortfolioValuesService implements PortfolioValues {

    private final Portfolios portfolios;
    private final Positions positions;
    private final PortfolioValuation valuation;

    PortfolioValuesService(Portfolios portfolios, Positions positions, PortfolioValuation valuation) {
        this.portfolios = portfolios;
        this.positions = positions;
        this.valuation = valuation;
    }

    @Override
    @Transactional(readOnly = true)
    public List<PortfolioValue> all() {
        Map<UUID, List<Position>> openByPortfolio =
                positions.findAllOpen().stream().collect(Collectors.groupingBy(Position::portfolioId));
        return portfolios.findAll().stream()
                .map(portfolio -> {
                    PortfolioSummary summary =
                            valuation.summarize(portfolio, openByPortfolio.getOrDefault(portfolio.id(), List.of()));
                    return new PortfolioValue(
                            portfolio.id(),
                            portfolio.ownerId(),
                            summary.name(),
                            summary.referenceCurrency().name(),
                            summary.initialCapital(),
                            summary.totalValue(),
                            summary.profitSinceStart(),
                            summary.isValuationComplete(),
                            summary.openPositionCount());
                })
                .toList();
    }
}

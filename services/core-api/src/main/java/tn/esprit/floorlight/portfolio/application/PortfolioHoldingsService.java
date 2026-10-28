package tn.esprit.floorlight.portfolio.application;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot.Holding;
import tn.esprit.floorlight.portfolio.PortfolioHoldings;
import tn.esprit.floorlight.portfolio.domain.Portfolio;
import tn.esprit.floorlight.portfolio.domain.Portfolios;

/** Composition valorisée d'un portefeuille, pour le module « Risque » (RSK-02). */
@Service
class PortfolioHoldingsService implements PortfolioHoldings {

    private final Portfolios portfolios;
    private final PortfolioValuation valuation;

    PortfolioHoldingsService(Portfolios portfolios, PortfolioValuation valuation) {
        this.portfolios = portfolios;
        this.valuation = valuation;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<HoldingsSnapshot> holdings(UUID portfolioId, UUID ownerId) {
        return portfolios
                .findById(portfolioId)
                .filter(portfolio -> portfolio.isOwnedBy(ownerId))
                .map(this::snapshot);
    }

    private HoldingsSnapshot snapshot(Portfolio portfolio) {
        List<PositionView> open = valuation.valueOpenPositions(portfolio);
        return new HoldingsSnapshot(
                portfolio.id(),
                portfolio.referenceCurrency().name(),
                portfolio.cash(),
                open.stream()
                        .map(view -> new Holding(
                                view.position().symbol(),
                                view.position().assetClass(),
                                PortfolioValuation.exposureCurrency(view.position()),
                                view.position().quantity(),
                                view.marketValue().orElse(view.position().costBasis())))
                        .toList(),
                open.stream().allMatch(view -> view.marketValue().isPresent()),
                portfolio.resetAt());
    }
}

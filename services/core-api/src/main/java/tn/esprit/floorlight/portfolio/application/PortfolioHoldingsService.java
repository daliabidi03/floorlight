package tn.esprit.floorlight.portfolio.application;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot.Holding;
import tn.esprit.floorlight.portfolio.OwnedPortfolio;
import tn.esprit.floorlight.portfolio.PortfolioHoldings;
import tn.esprit.floorlight.portfolio.domain.Portfolio;
import tn.esprit.floorlight.portfolio.domain.Portfolios;
import tn.esprit.floorlight.portfolio.domain.Positions;

/** Composition valorisée d'un portefeuille, pour le module « Risque » (RSK-02). */
@Service
class PortfolioHoldingsService implements PortfolioHoldings {

    private final Portfolios portfolios;
    private final Positions positions;
    private final PortfolioValuation valuation;

    PortfolioHoldingsService(Portfolios portfolios, Positions positions, PortfolioValuation valuation) {
        this.portfolios = portfolios;
        this.positions = positions;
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

    @Override
    @Transactional(readOnly = true)
    public List<OwnedPortfolio> withOpenPositions() {
        return positions.findPortfolioIdsWithOpenPositions().stream()
                .flatMap(portfolioId -> portfolios.findById(portfolioId).stream())
                .map(portfolio -> new OwnedPortfolio(portfolio.id(), portfolio.ownerId()))
                .toList();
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

package tn.esprit.floorlight.portfolio.application;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.portfolio.OwnerPortfolioValues;
import tn.esprit.floorlight.portfolio.domain.Portfolio;
import tn.esprit.floorlight.portfolio.domain.PortfolioKind;
import tn.esprit.floorlight.portfolio.domain.Portfolios;

/** Les portefeuilles d'un propriétaire à leur valeur du moment, pour Dali (EXT-103). */
@Component
class OwnerPortfolioValuesService implements OwnerPortfolioValues {

    private final Portfolios portfolios;
    private final PortfolioValuation valuation;

    OwnerPortfolioValuesService(Portfolios portfolios, PortfolioValuation valuation) {
        this.portfolios = portfolios;
        this.valuation = valuation;
    }

    @Override
    @Transactional(readOnly = true)
    public List<OwnedPortfolioValue> valuesOf(UUID ownerId) {
        return portfolios.findByOwner(ownerId).stream()
                .map(valuation::summarize)
                .map(summary -> new OwnedPortfolioValue(
                        summary.name(),
                        summary.referenceCurrency().name(),
                        summary.initialCapital(),
                        summary.cash(),
                        summary.totalValue(),
                        summary.profitSinceStart(),
                        summary.kind() == PortfolioKind.PERSONAL))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<PortfolioMove> movesOf(UUID ownerId) {
        return portfolios.findByOwner(ownerId).stream().map(this::moveOf).toList();
    }

    private PortfolioMove moveOf(Portfolio portfolio) {
        List<PositionMove> known = new ArrayList<>();
        List<String> unknown = new ArrayList<>();
        for (PositionView view : valuation.valueOpenPositions(portfolio)) {
            String symbol = view.position().symbol();
            view.dayChange()
                    .map(portfolio.referenceCurrency()::round)
                    .ifPresentOrElse(change -> known.add(new PositionMove(symbol, change)), () -> unknown.add(symbol));
        }
        return new PortfolioMove(
                portfolio.name(),
                portfolio.referenceCurrency().name(),
                portfolio.kind() == PortfolioKind.PERSONAL,
                List.copyOf(known),
                List.copyOf(unknown));
    }
}

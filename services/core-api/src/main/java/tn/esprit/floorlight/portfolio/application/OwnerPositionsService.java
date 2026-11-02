package tn.esprit.floorlight.portfolio.application;

import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.portfolio.OwnerPositions;
import tn.esprit.floorlight.portfolio.domain.Portfolio;
import tn.esprit.floorlight.portfolio.domain.Portfolios;
import tn.esprit.floorlight.portfolio.domain.Positions;

/** Portefeuilles et positions ouvertes d'un propriétaire, pour les exercices de l'Académie (FOR-03). */
@Component
class OwnerPositionsService implements OwnerPositions {

    private final Portfolios portfolios;
    private final Positions positions;

    OwnerPositionsService(Portfolios portfolios, Positions positions) {
        this.portfolios = portfolios;
        this.positions = positions;
    }

    @Override
    @Transactional(readOnly = true)
    public List<UUID> portfolioIdsOf(UUID ownerId) {
        return portfolios.findByOwner(ownerId).stream().map(Portfolio::id).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<OpenPosition> openPositionsOf(UUID ownerId) {
        return portfolioIdsOf(ownerId).stream()
                .flatMap(portfolioId -> positions.findOpenByPortfolio(portfolioId).stream())
                .map(position -> new OpenPosition(
                        position.portfolioId(),
                        position.symbol(),
                        position.assetClass(),
                        position.quantity(),
                        position.averagePrice()))
                .toList();
    }
}

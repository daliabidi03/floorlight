package tn.esprit.floorlight.portfolio.application;

import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.market.WatchedSymbolSource;
import tn.esprit.floorlight.portfolio.domain.Positions;

/** Instruments détenus dans une position ouverte : leur valeur se suit en direct. */
@Component
class OpenPositionSymbols implements WatchedSymbolSource {

    private final Positions positions;

    OpenPositionSymbols(Positions positions) {
        this.positions = positions;
    }

    @Override
    @Transactional(readOnly = true)
    public Set<String> watchedSymbols() {
        return Set.copyOf(positions.findOpenSymbols());
    }
}

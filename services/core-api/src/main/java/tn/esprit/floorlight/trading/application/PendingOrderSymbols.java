package tn.esprit.floorlight.trading.application;

import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.market.WatchedSymbolSource;
import tn.esprit.floorlight.trading.domain.Orders;

/** Instruments d'un ordre en attente : son déclenchement dépend de chaque cotation. */
@Component
class PendingOrderSymbols implements WatchedSymbolSource {

    private final Orders orders;

    PendingOrderSymbols(Orders orders) {
        this.orders = orders;
    }

    @Override
    @Transactional(readOnly = true)
    public Set<String> watchedSymbols() {
        return Set.copyOf(orders.findActiveSymbols());
    }
}

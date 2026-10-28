package tn.esprit.floorlight.market.domain;

import java.util.List;

/**
 * État des fournisseurs de cotations réelles publié par market-engine en mode Réel différé
 * (ADR-007 D17, ADR-010) : Yahoo Finance et la Banque centrale de Tunisie, chacun avec sa santé.
 */
public record RealDelayedState(List<ProviderState> providers) {

    public RealDelayedState {
        providers = List.copyOf(providers);
    }
}

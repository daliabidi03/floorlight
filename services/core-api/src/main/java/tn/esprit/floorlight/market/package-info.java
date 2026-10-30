/**
 * Module « Marché » : cache des cotations reçues de market-engine (Redis) et diffusion aux navigateurs par WebSocket ;
 * cache du catalogue des instruments et taux de change, pour les autres modules.
 *
 * <p>Exigences : UI-06, NFR-01, TRD-04. Construit en Phases 3 et 4.
 *
 * <p>API publique (paquet racine) : {@link tn.esprit.floorlight.market.InstrumentCatalogue},
 * {@link tn.esprit.floorlight.market.LatestPrices}, {@link tn.esprit.floorlight.market.ExchangeRates} ;
 * événement {@link tn.esprit.floorlight.market.PriceChanged} ; source d'instruments regardés
 * {@link tn.esprit.floorlight.market.WatchedSymbolSource}, que les autres modules fournissent (ADR-016 D10).
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles métier, sans Spring) ; {@code infrastructure} (JPA, Redis, clients HTTP)
 * → {@code domain}.
 */
@ApplicationModule(displayName = "Marché")
package tn.esprit.floorlight.market;

import org.springframework.modulith.ApplicationModule;

/**
 * Module « Marché » : cache des cotations reçues de market-engine (Redis) et diffusion aux navigateurs par WebSocket.
 *
 * <p>Exigences : UI-06, NFR-01. Construit en Phase 3.
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles métier, sans Spring) ; {@code infrastructure} (JPA, Redis, clients HTTP)
 * → {@code domain}.
 */
@ApplicationModule(displayName = "Marché")
package tn.esprit.salledemarche.market;

import org.springframework.modulith.ApplicationModule;

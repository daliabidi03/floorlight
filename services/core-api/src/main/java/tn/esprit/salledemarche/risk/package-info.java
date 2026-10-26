/**
 * Module « Risque » : feu de risque pré-trade, indicateurs de risque, limites d'exposition, vue avant / après post-trade.
 *
 * <p>Exigences : RSK-01, RSK-02, RSK-03, RSK-04, UI-08. Construit en Phase 4.
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles métier, sans Spring) ; {@code infrastructure} (JPA, Redis, clients HTTP)
 * → {@code domain}.
 */
@ApplicationModule(displayName = "Risque")
package tn.esprit.salledemarche.risk;

import org.springframework.modulith.ApplicationModule;

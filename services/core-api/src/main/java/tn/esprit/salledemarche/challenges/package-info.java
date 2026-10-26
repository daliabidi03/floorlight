/**
 * Module « Concours et défis » : concours à portefeuille dédié, classements ajustés au risque, défis, badges.
 *
 * <p>Exigences : FOR-06. Construit en Phase 6.
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles métier, sans Spring) ; {@code infrastructure} (JPA, Redis, clients HTTP)
 * → {@code domain}.
 */
@ApplicationModule(displayName = "Concours et défis")
package tn.esprit.salledemarche.challenges;

import org.springframework.modulith.ApplicationModule;

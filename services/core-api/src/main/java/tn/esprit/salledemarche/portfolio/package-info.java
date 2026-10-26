/**
 * Module « Portefeuilles » : liquidités, positions, P&L, transactions en ajout seul, conversions de devises, valorisation.
 *
 * <p>Exigences : TRD-03, TRD-04, TRD-05, UI-03, UI-04, UI-05. Construit en Phase 4.
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles métier, sans Spring) ; {@code infrastructure} (JPA, Redis, clients HTTP)
 * → {@code domain}.
 */
@ApplicationModule(displayName = "Portefeuilles")
package tn.esprit.salledemarche.portfolio;

import org.springframework.modulith.ApplicationModule;

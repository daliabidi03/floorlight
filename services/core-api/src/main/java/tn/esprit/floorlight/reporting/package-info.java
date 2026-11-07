/**
 * Module « Rapports » : le rapport hebdomadaire de chaque portefeuille (EXT-12).
 *
 * <p>Il lit les autres modules par leurs API publiques, garde ce qu'il a lu, et fait rédiger le PDF
 * par market-engine (ADR-040 D5).
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles métier, sans Spring) ; {@code infrastructure} (JPA, clients HTTP) →
 * {@code domain}.
 */
@ApplicationModule(displayName = "Rapports")
package tn.esprit.floorlight.reporting;

import org.springframework.modulith.ApplicationModule;

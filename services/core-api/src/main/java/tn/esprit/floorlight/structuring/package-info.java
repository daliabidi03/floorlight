/**
 * Module « Structuration » (EXT-145, EXT-146, ADR-090) : portefeuilles modèles mesurés par le risque,
 * politiques de diversification validées par l'administration et adoptées comme limites. Les produits
 * structurés sont valorisés par market-engine.
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles, sans Spring) ; {@code infrastructure} (SQL) → {@code domain}.
 */
@ApplicationModule(displayName = "Structuration")
package tn.esprit.floorlight.structuring;

import org.springframework.modulith.ApplicationModule;

/**
 * Module « Journal d'audit » : journal en ajout seul, chaîné par HMAC-SHA256, écrit dans la même
 * transaction que chaque action importante, consultable et vérifiable par l'administrateur.
 *
 * <p>Exigences : SEC-07, EXT-07. Construit en Phase 2 (ADR-005 §5).
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles métier, sans Spring) ; {@code infrastructure} (JDBC) → {@code domain}.
 */
@ApplicationModule(displayName = "Journal d'audit")
package tn.esprit.floorlight.audit;

import org.springframework.modulith.ApplicationModule;

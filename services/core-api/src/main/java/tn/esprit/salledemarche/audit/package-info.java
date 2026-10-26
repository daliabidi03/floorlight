/**
 * Module « Journal d'audit » : journal en ajout seul, chaîné par hash, et vérification de son intégrité.
 *
 * <p>Exigences : SEC-07, EXT-07. Construit en Phase 2.
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles métier, sans Spring) ; {@code infrastructure} (JPA, Redis, clients HTTP)
 * → {@code domain}.
 */
@ApplicationModule(displayName = "Journal d'audit")
package tn.esprit.salledemarche.audit;

import org.springframework.modulith.ApplicationModule;

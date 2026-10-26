/**
 * Module « Noyau partagé » : types communs à tous les modules (montants, devises, erreurs) et filtre du correlation-id.
 *
 * <p>Exigences : NFR-05. Construit en Phase 1.
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles métier, sans Spring) ; {@code infrastructure} (JPA, Redis, clients HTTP)
 * → {@code domain}.
 */
@ApplicationModule(displayName = "Noyau partagé")
package tn.esprit.salledemarche.shared;

import org.springframework.modulith.ApplicationModule;

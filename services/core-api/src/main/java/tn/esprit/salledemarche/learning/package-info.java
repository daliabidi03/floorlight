/**
 * Module « Formation » : parcours, leçons, quiz, exercices corrigés, scénarios de marché, progression.
 *
 * <p>Exigences : FOR-00 à FOR-08, ADM-03. Construit en Phase 6.
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles métier, sans Spring) ; {@code infrastructure} (JPA, Redis, clients HTTP)
 * → {@code domain}.
 */
@ApplicationModule(displayName = "Formation")
package tn.esprit.salledemarche.learning;

import org.springframework.modulith.ApplicationModule;

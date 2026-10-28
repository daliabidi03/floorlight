/**
 * Module « Formation » : glossaire central (dès l'étape A, 28/10/2026), puis parcours, leçons, quiz,
 * exercices corrigés, scénarios de marché, progression.
 *
 * <p>Exigences : EXT-08, CTX-02 (glossaire) ; FOR-00 à FOR-08, ADM-03 (Phase 6).
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles métier, sans Spring) ; {@code infrastructure} (JPA, Redis, clients HTTP)
 * → {@code domain}.
 */
@ApplicationModule(displayName = "Formation")
package tn.esprit.floorlight.learning;

import org.springframework.modulith.ApplicationModule;

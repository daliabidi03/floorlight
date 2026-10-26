/**
 * Module « Trading » : ordres (marché, limite, stop, stop-limite), validité, idempotence, exécutions.
 *
 * <p>Exigences : TRD-01, TRD-02, TRD-03, SEC-04. Construit en Phase 4.
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles métier, sans Spring) ; {@code infrastructure} (JPA, Redis, clients HTTP)
 * → {@code domain}.
 */
@ApplicationModule(displayName = "Trading")
package tn.esprit.salledemarche.trading;

import org.springframework.modulith.ApplicationModule;

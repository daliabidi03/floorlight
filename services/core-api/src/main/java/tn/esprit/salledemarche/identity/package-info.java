/**
 * Module « Identité » : comptes collaborateurs et clients, rôles, permissions fines, authentification, préférences d'interface.
 *
 * <p>Exigences : SEC-01, SEC-02, SEC-03, SEC-05, CTX-01, ADM-01, EXT-08. Construit en Phase 2.
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles métier, sans Spring) ; {@code infrastructure} (JPA, Redis, clients HTTP)
 * → {@code domain}.
 */
@ApplicationModule(displayName = "Identité")
package tn.esprit.salledemarche.identity;

import org.springframework.modulith.ApplicationModule;

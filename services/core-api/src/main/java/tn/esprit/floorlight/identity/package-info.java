/**
 * Module « Identité » : comptes collaborateurs et clients, rôles, permissions fines, authentification
 * (JWT ES256, rafraîchissement rotatif, 2FA TOTP), préférences, export et suppression des données.
 *
 * <p>Exigences : SEC-01, SEC-02, SEC-03, SEC-05, CTX-01, ADM-01, EXT-08. Construit en Phase 2 (ADR-005).
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles métier, sans Spring) ; {@code infrastructure} (JPA, SMTP, clés) →
 * {@code domain}. API publique pour les autres modules : {@link tn.esprit.floorlight.identity.UserDirectory}.
 */
@ApplicationModule(displayName = "Identité")
package tn.esprit.floorlight.identity;

import org.springframework.modulith.ApplicationModule;

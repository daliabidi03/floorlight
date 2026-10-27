/**
 * Module « Noyau partagé » : types communs à tous les modules (erreurs métier, données sensibles,
 * actions auditables, correlation-id) et briques techniques transverses (chiffrement des champs,
 * réponses d'erreur au format Problem Details).
 *
 * <p>Exigences : NFR-05, SEC-03, SEC-07. Construit en Phases 1 et 2.
 *
 * <p>Les types du paquet racine forment l'API publique du module, utilisable par tous les autres.
 */
@ApplicationModule(displayName = "Noyau partagé")
package tn.esprit.floorlight.shared;

import org.springframework.modulith.ApplicationModule;

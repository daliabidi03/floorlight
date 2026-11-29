/**
 * Module « Command Center » : le tableau de bord d'un coup d'œil (EXT-243, partie B, ADR-110 B7).
 *
 * <p>Une seule lecture agrégée, {@code GET /api/v1/dashboard/command-center}. Il lit les autres
 * modules par leurs API publiques, et market-engine, ai-service et risk-lab par leurs routes
 * publiques, avec le jeton de l'utilisateur : chacun garde ses propres droits, ni plus ni moins.
 * Aucune connexion à la base n'est gardée pendant un appel à un autre service (ADR-108 D16).
 *
 * <p>Couches : {@code api} (contrôleur et DTO) → {@code application} (assemblage, cache court par
 * utilisateur) → {@code domain} (règles du Radar et de la prochaine étape, sans Spring) ;
 * {@code infrastructure} (clients HTTP) → {@code domain}.
 */
@ApplicationModule(displayName = "Command Center")
package tn.esprit.floorlight.commandcenter;

import org.springframework.modulith.ApplicationModule;

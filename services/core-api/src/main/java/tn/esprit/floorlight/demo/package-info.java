/**
 * Module « Démonstration » (étape E, ADR-017) : clients de démonstration rejoués sur 6 mois aux
 * prix historiques réels, par {@code task seed:demo}, en développement seulement.
 *
 * <p>Le rejeu tourne dans un processus core-api à part (profil {@code demo-replay}) : son horloge et
 * ses cours sont ceux de l'instant rejoué, et chaque client passe par l'API de la plateforme comme
 * un vrai client (portefeuilles, ordres, protections, limites). Les ordres sont donc jugés par le
 * même modèle d'exécution que le trading manuel, sans raccourci. Les comptes sont étiquetés
 * « Démonstration ».
 *
 * <p>Couches : {@code domain} (profils, décisions tirées au sort avec une graine fixe, journées
 * rejouées, sans Spring) ← {@code application} (déroulé du rejeu, réinitialisation) ←
 * {@code infrastructure} (horloge rejouée, appels HTTP, historique réel de market-engine).
 */
@ApplicationModule(displayName = "Démonstration")
package tn.esprit.floorlight.demo;

import org.springframework.modulith.ApplicationModule;

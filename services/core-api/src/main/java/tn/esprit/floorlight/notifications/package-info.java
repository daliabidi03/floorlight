/**
 * Module « Notifications » : la cloche, les préférences par type, les alertes de prix et les annonces
 * de l'administration (EXT-53 à EXT-55, ADR-052). Il écoute les faits publiés par les autres modules
 * (ordres, calculs, concours, sécurité, Salle des jeux) et n'a pas d'API publique : aucun module n'en
 * dépend.
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (écouteurs, cas d'usage) →
 * {@code domain} (règles, textes, ports) ; {@code infrastructure} (SQL, STOMP, SMTP) → {@code domain}.
 */
@ApplicationModule(displayName = "Notifications")
package tn.esprit.floorlight.notifications;

import org.springframework.modulith.ApplicationModule;

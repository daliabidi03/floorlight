/**
 * Module « Administration » : informations sur la plateforme, paramètres, statistiques globales, supervision.
 *
 * <p>Exigences : ADM-06, ADM-09, ADM-11, ADM-12. Construit en Phases 1 et 10.
 *
 * <p>Couches : {@code api} (contrôleurs REST et DTO) → {@code application} (cas d'usage) →
 * {@code domain} (règles métier, sans Spring) ; {@code infrastructure} (JPA, Redis, clients HTTP)
 * → {@code domain}.
 */
@ApplicationModule(displayName = "Administration")
package tn.esprit.salledemarche.admin;

import org.springframework.modulith.ApplicationModule;

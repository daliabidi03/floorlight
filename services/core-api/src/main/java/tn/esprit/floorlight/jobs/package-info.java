/**
 * Module « Calculs longs » : relaie à son propriétaire, en direct, la progression des jobs des services Python
 * (backtests, puis entraînements, stress tests, provisionnement), publiée sur Redis {@code jobs.events}.
 *
 * <p>Exigences : NFR-01 (calculs longs en jobs asynchrones, avec progression), UI-09. Construit en Phase 5
 * (ADR-002 D8, ADR-021). API publique : l'événement {@link tn.esprit.floorlight.jobs.JobFinished}, écouté par les
 * notifications (ADR-052).
 *
 * <p>Couches : {@code application} (relais) → {@code domain} (message, port) ; {@code infrastructure} (Redis,
 * STOMP) → {@code domain}.
 */
@ApplicationModule(displayName = "Calculs longs")
package tn.esprit.floorlight.jobs;

import org.springframework.modulith.ApplicationModule;

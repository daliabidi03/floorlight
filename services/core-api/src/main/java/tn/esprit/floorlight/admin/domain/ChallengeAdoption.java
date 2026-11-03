package tn.esprit.floorlight.admin.domain;

/**
 * Un défi dans les statistiques de l'Arène (ADM-11, ADR-026 D8) : comptes de la population choisie
 * dont la réussite a été constatée. Un défi se vérifie quand l'élève ouvre l'Arène (D5) : un
 * élève qui l'a rempli sans l'ouvrir n'est pas encore compté.
 *
 * @param accounts réussites constatées, depuis toujours
 * @param achievedInPeriod parmi elles, celles dont l'événement qui a rempli le défi tombe dans la
 *     période
 */
public record ChallengeAdoption(String code, String title, String badgeName, long accounts, long achievedInPeriod) {}

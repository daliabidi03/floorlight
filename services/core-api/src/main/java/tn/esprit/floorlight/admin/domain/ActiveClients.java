package tn.esprit.floorlight.admin.domain;

/**
 * Clients actifs, c'est-à-dire avec au moins une action faite par eux-mêmes au journal d'audit
 * (pas ce que la plateforme fait en leur nom : exécutions, déclenchements, expirations) :
 * aujourd'hui, sur les 7 et sur les 30 derniers jours (UTC, jour en cours compris). Chacun compte
 * une fois par fenêtre.
 */
public record ActiveClients(long today, long last7Days, long last30Days) {}

package tn.esprit.floorlight.jobs.domain;

/** L'avancement d'un job vient d'arriver d'un service Python (événement interne, synchrone). */
public record JobEventReceived(JobEvent event) {}

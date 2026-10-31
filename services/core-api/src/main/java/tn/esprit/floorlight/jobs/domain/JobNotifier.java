package tn.esprit.floorlight.jobs.domain;

/** Envoi de l'avancement d'un job à son seul propriétaire (port ; implémenté en WebSocket STOMP). */
public interface JobNotifier {

    void notifyOwner(JobEvent event);
}

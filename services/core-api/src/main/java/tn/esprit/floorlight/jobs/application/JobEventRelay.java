package tn.esprit.floorlight.jobs.application;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import tn.esprit.floorlight.jobs.JobFinished;
import tn.esprit.floorlight.jobs.domain.JobEventReceived;
import tn.esprit.floorlight.jobs.domain.JobNotifier;

/**
 * Relais de la progression des jobs (ADR-002 D8) : chaque étape reçue part chez le propriétaire du
 * job ; un job réussi ou échoué devient aussi un fait pour les notifications (EXT-53, ADR-052 D2).
 */
@Component
class JobEventRelay {

    private static final String SUCCEEDED = "SUCCEEDED";
    private static final String FAILED = "FAILED";

    private final JobNotifier notifier;
    private final ApplicationEventPublisher events;
    private final TransactionTemplate transaction;

    JobEventRelay(JobNotifier notifier, ApplicationEventPublisher events, TransactionTemplate transaction) {
        this.notifier = notifier;
        this.events = events;
        this.transaction = transaction;
    }

    @EventListener
    void onJobEvent(JobEventReceived received) {
        var event = received.event();
        notifier.notifyOwner(event);
        boolean isSucceeded = SUCCEEDED.equals(event.status());
        if (isSucceeded || FAILED.equals(event.status())) {
            // Dans une transaction : le registre des événements le garde jusqu'à sa notification
            transaction.executeWithoutResult(status -> events.publishEvent(
                    new JobFinished(event.ownerId(), event.jobId(), event.kind(), isSucceeded, event.message())));
        }
    }
}

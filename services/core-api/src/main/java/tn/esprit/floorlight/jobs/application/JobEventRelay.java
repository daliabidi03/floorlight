package tn.esprit.floorlight.jobs.application;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.jobs.domain.JobEventReceived;
import tn.esprit.floorlight.jobs.domain.JobNotifier;

/** Relais de la progression des jobs (ADR-002 D8) : chaque étape reçue part chez le propriétaire du job. */
@Component
class JobEventRelay {

    private final JobNotifier notifier;

    JobEventRelay(JobNotifier notifier) {
        this.notifier = notifier;
    }

    @EventListener
    void onJobEvent(JobEventReceived received) {
        notifier.notifyOwner(received.event());
    }
}

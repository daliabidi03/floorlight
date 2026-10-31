package tn.esprit.floorlight.jobs.infrastructure;

import java.util.UUID;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.jobs.domain.JobEvent;
import tn.esprit.floorlight.jobs.domain.JobNotifier;

/** {@code /user/queue/jobs} : seul le propriétaire du job reçoit son avancement (barre de progression). */
@Component
class StompJobNotifier implements JobNotifier {

    static final String DESTINATION = "/queue/jobs";

    private final SimpMessagingTemplate messaging;

    StompJobNotifier(SimpMessagingTemplate messaging) {
        this.messaging = messaging;
    }

    /** Message envoyé : sans l'identifiant du propriétaire, que le navigateur connaît déjà. */
    record JobMessage(
            String service, UUID jobId, String kind, String status, int progress, String message, UUID resultId) {}

    @Override
    public void notifyOwner(JobEvent event) {
        messaging.convertAndSendToUser(
                event.ownerId().toString(),
                DESTINATION,
                new JobMessage(
                        event.service(),
                        event.jobId(),
                        event.kind(),
                        event.status(),
                        event.progress(),
                        event.message(),
                        event.resultId()));
    }
}

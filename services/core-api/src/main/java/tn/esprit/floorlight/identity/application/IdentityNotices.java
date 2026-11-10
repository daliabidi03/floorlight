package tn.esprit.floorlight.identity.application;

import java.time.Instant;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.identity.AccountErased;
import tn.esprit.floorlight.identity.SecurityNotice;

/** Les faits du module Identité que d'autres modules écoutent (notifications, effacement). */
@Component
class IdentityNotices {

    private final ApplicationEventPublisher events;

    IdentityNotices(ApplicationEventPublisher events) {
        this.events = events;
    }

    void security(UUID userId, SecurityNotice.Kind kind, String detail, Instant at) {
        events.publishEvent(new SecurityNotice(userId, kind, detail, at));
    }

    void erased(UUID userId) {
        events.publishEvent(new AccountErased(userId));
    }
}

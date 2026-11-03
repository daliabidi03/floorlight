package tn.esprit.floorlight.learning.application;

import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;

/**
 * Le journal d'audit des contenus pédagogiques (ADR-027 D6) : chaque geste du formateur, écrit
 * dans la même transaction que le contenu.
 */
@Component
public class ContentAudit {

    static final String LESSON_TARGET = "LESSON";
    static final String COURSE_TARGET = "COURSE";
    static final String EXERCISE_TARGET = "EXERCISE";

    private final ApplicationEventPublisher events;

    ContentAudit(ApplicationEventPublisher events) {
        this.events = events;
    }

    /** Qui agit sur les contenus, et avec quels rôles. */
    public record ContentAuthor(UUID id, Set<String> roles) {

        public ContentAuthor {
            roles = Set.copyOf(roles);
        }
    }

    void record(
            ContentAuthor author, AuditAction action, String targetType, String targetId, Map<String, String> details) {
        events.publishEvent(new AuditableAction(author.id(), author.roles(), action, targetType, targetId, details));
    }
}

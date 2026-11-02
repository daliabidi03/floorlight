package tn.esprit.floorlight.learning.domain;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/** Les leçons ouvertes par chaque élève, avec la date de la première lecture (FOR-07). */
public interface LessonReads {

    /** Note la première lecture ; une relecture ne change rien. */
    void markRead(UUID userId, String lessonSlug, Instant readAt);

    Map<String, Instant> findByUser(UUID userId);
}

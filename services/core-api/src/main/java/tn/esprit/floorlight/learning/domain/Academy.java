package tn.esprit.floorlight.learning.domain;

import java.util.List;
import java.util.Optional;

/** Les parcours et les leçons de l'Académie (FOR-01), lus en base. */
public interface Academy {

    /** Les trois parcours, dans l'ordre, chacun avec le plan de ses leçons. */
    List<CourseOutline> outlines();

    Optional<PlacedLesson> findLesson(String slug);
}

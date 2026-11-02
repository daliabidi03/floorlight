package tn.esprit.floorlight.learning.domain;

import java.util.List;

/** Un parcours et le plan de ses leçons, dans l'ordre. */
public record CourseOutline(CourseLevel level, String title, String summary, List<LessonOutline> lessons) {

    public CourseOutline {
        lessons = List.copyOf(lessons);
    }
}

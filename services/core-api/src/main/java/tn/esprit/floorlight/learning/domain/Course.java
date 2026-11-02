package tn.esprit.floorlight.learning.domain;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Un parcours de l'Académie (FOR-01) : au moins 6 leçons, dans l'ordre où on les suit. */
public record Course(CourseLevel level, String title, String summary, List<Lesson> lessons) {

    public static final int MIN_LESSONS = 6;

    public Course {
        if (level == null) {
            throw new IllegalArgumentException("Parcours sans niveau");
        }
        if (title == null || title.isBlank() || summary == null || summary.isBlank()) {
            throw new IllegalArgumentException(level + " : titre et résumé attendus");
        }
        if (lessons == null || lessons.size() < MIN_LESSONS) {
            throw new IllegalArgumentException(level + " : au moins " + MIN_LESSONS + " leçons");
        }
        lessons = List.copyOf(lessons);
        Set<String> slugs = new HashSet<>();
        for (Lesson lesson : lessons) {
            if (!slugs.add(lesson.slug())) {
                throw new IllegalArgumentException(level + " : leçon en double " + lesson.slug());
            }
        }
    }
}

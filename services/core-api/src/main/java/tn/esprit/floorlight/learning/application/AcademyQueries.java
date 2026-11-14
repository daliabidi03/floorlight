package tn.esprit.floorlight.learning.application;

import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.learning.domain.Academy;
import tn.esprit.floorlight.learning.domain.CourseOutline;
import tn.esprit.floorlight.learning.domain.LessonOutline;
import tn.esprit.floorlight.learning.domain.PlacedLesson;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/** Lecture de l'Académie : les parcours, et une leçon avec ses voisines dans son parcours. */
@Service
public class AcademyQueries {

    private final Academy academy;

    AcademyQueries(Academy academy) {
        this.academy = academy;
    }

    /**
     * Une leçon, son parcours, son rang parmi les leçons publiées (à partir de 1) et les leçons qui
     * la précèdent et la suivent (null aux bouts).
     */
    public record LessonView(
            PlacedLesson placed, CourseOutline course, int rank, LessonOutline previous, LessonOutline next) {}

    @Transactional(readOnly = true)
    public List<CourseOutline> courses() {
        return academy.outlines();
    }

    /**
     * La leçon d'exemple d'un visiteur (EXT-97) : la première leçon publiée du premier parcours, en
     * lecture seule ; ni quiz ni progression sans compte.
     */
    @Transactional(readOnly = true)
    public LessonView sampleLesson() {
        String slug = academy.outlines().stream()
                .flatMap(course -> course.lessons().stream())
                .map(LessonOutline::slug)
                .findFirst()
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND, "LESSON_NOT_FOUND", "Aucune leçon n'est publiée pour le moment."));
        return lesson(slug);
    }

    @Transactional(readOnly = true)
    public LessonView lesson(String slug) {
        PlacedLesson placed = academy.findLesson(slug)
                .orElseThrow(() ->
                        new BusinessException(Kind.NOT_FOUND, "LESSON_NOT_FOUND", "Cette leçon n'existe pas ou plus."));
        CourseOutline course = academy.outlines().stream()
                .filter(outline -> outline.level() == placed.level())
                .findFirst()
                .orElseThrow();
        // Les voisines dans la liste publiée : un brouillon ou une leçon archivée laisse un rang vide
        List<LessonOutline> lessons = course.lessons();
        int index = lessons.stream().map(LessonOutline::slug).toList().indexOf(slug);
        LessonOutline previous = index > 0 ? lessons.get(index - 1) : null;
        LessonOutline next = index + 1 < lessons.size() ? lessons.get(index + 1) : null;
        return new LessonView(placed, course, index + 1, previous, next);
    }
}

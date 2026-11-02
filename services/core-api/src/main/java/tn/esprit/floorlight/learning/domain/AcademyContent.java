package tn.esprit.floorlight.learning.domain;

import java.util.Arrays;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Tout le contenu de l'Académie, vérifié d'un bloc avant d'arriver en base (ADR-023 D2) : les trois
 * parcours dans l'ordre, des leçons uniques, des mots du glossaire qui existent, une fiche par
 * classe d'actifs et pas davantage.
 */
public record AcademyContent(List<Course> courses) {

    public AcademyContent {
        if (courses == null) {
            throw new IllegalArgumentException("Aucun parcours");
        }
        courses = List.copyOf(courses);
        List<CourseLevel> levels = courses.stream().map(Course::level).toList();
        if (!levels.equals(Arrays.asList(CourseLevel.values()))) {
            throw new IllegalArgumentException("Parcours attendus, dans l'ordre : " + List.of(CourseLevel.values()));
        }
        Set<String> slugs = new HashSet<>();
        Set<LessonAssetClass> sheets = EnumSet.noneOf(LessonAssetClass.class);
        for (Lesson lesson : lessonsOf(courses)) {
            if (!slugs.add(lesson.slug())) {
                throw new IllegalArgumentException("Leçon en double : " + lesson.slug());
            }
            if (lesson.isAssetClassSheet() && !sheets.add(lesson.assetClass())) {
                throw new IllegalArgumentException("Deux fiches pour la classe " + lesson.assetClass());
            }
        }
        if (!sheets.equals(EnumSet.allOf(LessonAssetClass.class))) {
            throw new IllegalArgumentException("Une fiche par classe d'actifs attendue, trouvées : " + sheets);
        }
    }

    /** Toutes les leçons, parcours après parcours. */
    public List<Lesson> lessons() {
        return lessonsOf(courses);
    }

    private static List<Lesson> lessonsOf(List<Course> courses) {
        return courses.stream().flatMap(course -> course.lessons().stream()).toList();
    }

    /** Vérifie que chaque mot cité par une leçon est dans le glossaire central (EXT-08). */
    public void requireGlossaryCodes(Set<String> knownCodes) {
        List<String> unknown = lessons().stream()
                .flatMap(lesson -> lesson.glossaryCodes().stream())
                .filter(code -> !knownCodes.contains(code))
                .distinct()
                .toList();
        if (!unknown.isEmpty()) {
            throw new IllegalArgumentException("Mots absents du glossaire : " + unknown);
        }
    }
}

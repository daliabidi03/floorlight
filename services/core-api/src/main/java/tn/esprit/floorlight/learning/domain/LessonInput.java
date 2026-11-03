package tn.esprit.floorlight.learning.domain;

import java.util.List;

/**
 * Ce qu'un formateur écrit pour une leçon (ADR-027 D1) : tout sauf son identifiant, tiré du titre
 * à la création, et sa classe d'actifs, que seules les quatre fiches livrées ont.
 */
public record LessonInput(
        String title,
        String summary,
        int durationMinutes,
        List<String> skills,
        List<String> glossaryCodes,
        List<LessonSection> sections,
        LessonDiagram diagram,
        SimulatorLink simulatorLink) {

    /** La leçon vérifiée par {@link Lesson} : un refus dit ce qui manque. */
    public Lesson toLesson(String slug, LessonAssetClass assetClass) {
        return ContentCheck.accepted(
                "LESSON_INVALID",
                () -> new Lesson(
                        slug,
                        title == null ? null : title.strip(),
                        summary == null ? null : summary.strip(),
                        durationMinutes,
                        assetClass,
                        skills,
                        glossaryCodes,
                        sections,
                        diagram,
                        simulatorLink));
    }
}

package tn.esprit.floorlight.learning.infrastructure;

import java.util.List;
import tn.esprit.floorlight.learning.domain.LessonDiagram;
import tn.esprit.floorlight.learning.domain.LessonSection;
import tn.esprit.floorlight.learning.domain.SimulatorLink;

/** La colonne {@code core.lessons.content} (JSONB) : ce qu'une leçon a de plus que son plan. */
record LessonContent(
        List<String> skills,
        List<String> glossaryCodes,
        List<LessonSection> sections,
        LessonDiagram diagram,
        SimulatorLink simulatorLink) {}

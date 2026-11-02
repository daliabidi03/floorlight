package tn.esprit.floorlight.learning.domain;

import java.util.List;

/** Une section d'une leçon : un intertitre et ses blocs. */
public record LessonSection(String heading, List<LessonBlock> blocks) {

    public LessonSection {
        if (heading == null || heading.isBlank()) {
            throw new IllegalArgumentException("Section sans intertitre");
        }
        if (blocks == null || blocks.isEmpty()) {
            throw new IllegalArgumentException("Section « " + heading + " » sans contenu");
        }
        blocks = List.copyOf(blocks);
    }
}

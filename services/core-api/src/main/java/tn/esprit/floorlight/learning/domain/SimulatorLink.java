package tn.esprit.floorlight.learning.domain;

import java.util.regex.Pattern;

/**
 * Le lien « Essayer dans le simulateur » d'une leçon (FOR-01, CTX-03) : vers un écran de
 * l'application, jamais vers un autre site.
 */
public record SimulatorLink(String label, String path) {

    /** Les écrans où l'on pratique ce qu'une leçon explique. */
    private static final Pattern APPLICATION_SCREEN = Pattern.compile(
            "^/(markets|trade|portfolios|transactions|strategies|my-analyses|dashboard|academy|arena)([/?#][^\\s]*)?$");

    public SimulatorLink {
        if (label == null || label.isBlank()) {
            throw new IllegalArgumentException("Lien vers le simulateur sans libellé");
        }
        if (path == null || !APPLICATION_SCREEN.matcher(path).matches()) {
            throw new IllegalArgumentException("Lien vers un écran inconnu : " + path);
        }
    }
}

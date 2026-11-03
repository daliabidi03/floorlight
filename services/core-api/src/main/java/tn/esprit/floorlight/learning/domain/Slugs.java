package tn.esprit.floorlight.learning.domain;

import java.text.Normalizer;
import java.util.Locale;
import java.util.Set;

/**
 * L'identifiant d'une leçon ou d'un exercice, tiré de son titre à la création (ADR-027 D2) : en
 * minuscules, sans accent, des tirets entre les mots ; un numéro s'il est déjà pris. Il ne change
 * plus ensuite : les adresses et l'historique des élèves y renvoient.
 */
public final class Slugs {

    private static final int MAX_LENGTH = 60;

    private Slugs() {}

    public static String fromTitle(String title, Set<String> taken) {
        String base = Normalizer.normalize(title == null ? "" : title, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");
        if (base.length() > MAX_LENGTH) {
            base = base.substring(0, MAX_LENGTH).replaceAll("-+$", "");
        }
        if (base.isEmpty()) {
            base = "lecon";
        }
        String candidate = base;
        for (int suffix = 2; taken.contains(candidate); suffix++) {
            candidate = base + "-" + suffix;
        }
        return candidate;
    }
}

package tn.esprit.floorlight.learning.domain;

import java.util.List;
import java.util.regex.Pattern;

/**
 * Une leçon de l'Académie (FOR-01, ADR-023 D2) : courte, en français simple, avec un schéma
 * interactif, un lien « Essayer dans le simulateur » et les mots du glossaire qu'elle explique.
 * Une fiche de classe d'actifs (FOR-02) a les quatre parties exigées.
 */
public record Lesson(
        String slug,
        String title,
        String summary,
        int durationMinutes,
        LessonAssetClass assetClass,
        List<String> skills,
        List<String> glossaryCodes,
        List<LessonSection> sections,
        LessonDiagram diagram,
        SimulatorLink simulatorLink) {

    /** Les quatre parties d'une fiche de classe d'actifs (FOR-02), dans cet ordre. */
    public static final List<String> SHEET_SECTIONS =
            List.of("Définition", "Fonctionnement", "Risques", "Exemple chiffré");

    private static final Pattern SLUG = Pattern.compile("^[a-z0-9]+(-[a-z0-9]+)*$");
    private static final int MAX_DURATION_MINUTES = 15;
    private static final int MAX_TITLE_LENGTH = 90;
    private static final int MAX_SUMMARY_LENGTH = 240;

    public Lesson {
        if (slug == null || !SLUG.matcher(slug).matches()) {
            throw new IllegalArgumentException("Identifiant de leçon invalide : " + slug);
        }
        requireText(title, MAX_TITLE_LENGTH, slug + " : titre");
        requireText(summary, MAX_SUMMARY_LENGTH, slug + " : résumé");
        if (durationMinutes < 1 || durationMinutes > MAX_DURATION_MINUTES) {
            throw new IllegalArgumentException(slug + " : une leçon courte dure de 1 à 15 minutes");
        }
        skills = List.copyOf(requireNonEmpty(skills, slug + " : compétences"));
        glossaryCodes = List.copyOf(requireNonEmpty(glossaryCodes, slug + " : mots du glossaire"));
        sections = List.copyOf(requireNonEmpty(sections, slug + " : sections"));
        if (diagram == null) {
            throw new IllegalArgumentException(slug + " : schéma interactif manquant");
        }
        if (simulatorLink == null) {
            throw new IllegalArgumentException(slug + " : lien « Essayer dans le simulateur » manquant");
        }
        if (assetClass != null) {
            List<String> headings =
                    sections.stream().map(LessonSection::heading).toList();
            if (!headings.equals(SHEET_SECTIONS)) {
                throw new IllegalArgumentException(slug + " : une fiche a les parties " + SHEET_SECTIONS);
            }
        }
    }

    public boolean isAssetClassSheet() {
        return assetClass != null;
    }

    private static void requireText(String text, int maxLength, String what) {
        if (text == null || text.isBlank() || text.length() > maxLength) {
            throw new IllegalArgumentException(what + " : de 1 à " + maxLength + " caractères");
        }
    }

    private static <T> List<T> requireNonEmpty(List<T> values, String what) {
        if (values == null || values.isEmpty()) {
            throw new IllegalArgumentException(what + " : au moins un attendu");
        }
        return values;
    }
}

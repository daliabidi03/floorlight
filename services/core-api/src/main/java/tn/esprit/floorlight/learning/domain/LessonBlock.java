package tn.esprit.floorlight.learning.domain;

import java.util.List;

/**
 * Un bloc de texte d'une leçon (ADR-023 D2). Le texte est affiché tel quel : aucune balise n'est
 * interprétée, rien n'est à assainir.
 */
public record LessonBlock(BlockKind kind, String text, List<String> items) {

    private static final int MAX_TEXT_LENGTH = 1_200;

    public LessonBlock {
        if (kind == null) {
            throw new IllegalArgumentException("Bloc sans sorte");
        }
        items = items == null ? List.of() : List.copyOf(items);
        boolean hasText = text != null && !text.isBlank();
        switch (kind) {
            case PARAGRAPH, KEY_POINT -> {
                require(hasText, kind + " : texte manquant");
                require(items.isEmpty(), kind + " : pas de liste attendue");
            }
            case BULLETS -> {
                require(!items.isEmpty(), "Liste vide");
                require(!hasText, "Liste : pas de texte attendu");
            }
            case EXAMPLE -> {
                require(hasText, "Exemple chiffré sans titre");
                require(!items.isEmpty(), "Exemple chiffré sans étape");
                require(
                        items.stream().anyMatch(item -> item.matches(".*[0-9].*")),
                        "Exemple chiffré sans aucun chiffre : " + text);
            }
        }
        require(text == null || text.length() <= MAX_TEXT_LENGTH, "Texte trop long");
        require(items.stream().noneMatch(String::isBlank), "Élément de liste vide");
    }

    private static void require(boolean condition, String message) {
        if (!condition) {
            throw new IllegalArgumentException(message);
        }
    }
}

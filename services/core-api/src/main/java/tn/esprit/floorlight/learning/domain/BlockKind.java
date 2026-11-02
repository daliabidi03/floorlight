package tn.esprit.floorlight.learning.domain;

/** Les quatre sortes de blocs d'une leçon (ADR-023 D2) : jamais de HTML ni de Markdown stocké. */
public enum BlockKind {
    /** Un paragraphe : {@code text}. */
    PARAGRAPH,
    /** Une liste à puces : {@code items}. */
    BULLETS,
    /** Un exemple chiffré : son titre dans {@code text}, ses étapes dans {@code items}. */
    EXAMPLE,
    /** La phrase « À retenir » : {@code text}. */
    KEY_POINT
}

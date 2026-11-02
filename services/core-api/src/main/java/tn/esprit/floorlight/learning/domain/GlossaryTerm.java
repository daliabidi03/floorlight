package tn.esprit.floorlight.learning.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Un terme du glossaire central (EXT-08) : sa définition en français simple, un exemple chiffré et,
 * s'il y en a une, la leçon de l'Académie qui l'explique.
 * Le code est stable : l'interface s'en sert pour placer la bulle « C'est quoi ? » au bon endroit.
 */
@Entity
@Table(name = "glossary_terms")
public class GlossaryTerm {

    @Id
    private String code;

    @Enumerated(EnumType.STRING)
    private GlossaryCategory category;

    private String term;

    private String definition;

    private String example;

    /** La leçon de l'Académie qui explique le terme (CTX-03, ADR-023 D5), s'il y en a une. */
    @Column(name = "lesson_slug")
    private String lessonSlug;

    /** Réservé à JPA. */
    protected GlossaryTerm() {}

    public String code() {
        return code;
    }

    public GlossaryCategory category() {
        return category;
    }

    public String term() {
        return term;
    }

    public String definition() {
        return definition;
    }

    public String example() {
        return example;
    }

    public String lessonSlug() {
        return lessonSlug;
    }
}

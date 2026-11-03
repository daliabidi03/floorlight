package tn.esprit.floorlight.learning.application;

import java.text.Collator;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.learning.domain.Academy;
import tn.esprit.floorlight.learning.domain.GlossaryTerm;
import tn.esprit.floorlight.learning.domain.GlossaryTerms;

/** Lecture du glossaire central (EXT-08), dans l'ordre alphabétique français (accents compris). */
@Service
public class GlossaryQueries {

    private final GlossaryTerms terms;
    private final Academy academy;

    GlossaryQueries(GlossaryTerms terms, Academy academy) {
        this.terms = terms;
        this.academy = academy;
    }

    /**
     * Un terme et la leçon qui l'explique, seulement si elle est publiée : un brouillon ou une
     * leçon archivée n'est pas proposé aux élèves (ADR-027 D2).
     */
    public record Entry(GlossaryTerm term, String lessonSlug) {}

    @Transactional(readOnly = true)
    public List<Entry> allTerms() {
        Set<String> published = academy.outlines().stream()
                .flatMap(course -> course.lessons().stream())
                .map(lesson -> lesson.slug())
                .collect(Collectors.toSet());
        Collator french = Collator.getInstance(Locale.FRENCH);
        return terms.findAll().stream()
                .sorted(Comparator.comparing(GlossaryTerm::term, french))
                .map(term -> new Entry(term, published.contains(term.lessonSlug()) ? term.lessonSlug() : null))
                .toList();
    }
}
